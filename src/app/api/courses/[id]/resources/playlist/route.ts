/**
 * POST /api/courses/:id/resources/playlist
 *
 * Import all videos from a YouTube playlist as resources.
 * Metadata-first: creates all resource entries immediately,
 * then attempts best-effort transcript fetch per video.
 */

import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';
import { isFeatureEnabled } from '@/lib/db-feature-flags';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/constants';
import { bulkCreateResources, updateResourceContent } from '@/lib/db-resources';
import { extractPlaylistId, fetchPlaylistVideos } from '@/lib/youtube/playlist-fetcher';
import { fetchTranscript, RateLimitError } from '@/lib/youtube/transcript-fetcher';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    // Feature flag
    const enabled = await isFeatureEnabled('yt_auto');
    if (!enabled) return apiError('YouTube auto-import is not enabled', 403);

    const { id } = await params;
    const courseId = parseInt(id, 10);
    if (isNaN(courseId)) return apiError('Invalid course ID', 400);

    const owns = await verifyCourseOwnership(courseId, user.id);
    if (!owns) return apiError('Course not found', 404);

    // Rate limit
    const rateCheck = checkRateLimit('playlist_import', RATE_LIMITS.playlist_import);
    if (!rateCheck.allowed) {
      return apiError(`Rate limit exceeded. Try again in ${Math.ceil(rateCheck.resetMs / 60000)} minutes`, 429);
    }

    // Parse URL
    let body: { url?: string };
    try {
      body = await req.json();
    } catch {
      return apiError('Invalid request body', 400);
    }

    const { url } = body;
    if (!url) return apiError('Playlist URL is required', 400);

    const playlistId = extractPlaylistId(url);
    if (!playlistId) {
      return apiError('Invalid YouTube playlist URL. Expected format: youtube.com/playlist?list=PLxxxxxx', 400);
    }

    // Get API key
    const { env } = getCloudflareContext();
    const apiKey = env.YOUTUBE_API_KEY;
    if (!apiKey) {
      return apiError('YouTube API is not configured. Contact the administrator.', 503);
    }

    // Step 1: Fetch all video metadata (fast, always completes)
    const playlist = await fetchPlaylistVideos(playlistId, apiKey);

    if (playlist.videos.length === 0) {
      return apiError('Playlist is empty or all videos are private/deleted', 404);
    }

    // Step 2: Create resource entries for all videos
    const resources = await bulkCreateResources(
      playlist.videos.map((v) => ({
        courseId,
        type: 'youtube' as const,
        url: `https://www.youtube.com/watch?v=${v.videoId}`,
        title: v.title,
      })),
    );

    // Step 3: Best-effort transcript fetch (sequential with delay)
    let transcriptsFetched = 0;
    let transcriptsFailed = 0;
    let rateLimited = false;

    for (let i = 0; i < resources.length; i++) {
      if (rateLimited) {
        transcriptsFailed++;
        continue;
      }

      const resource = resources[i];
      const video = playlist.videos[i];

      try {
        const transcript = await fetchTranscript(video.videoId);
        if (transcript) {
          await updateResourceContent(resource.id, {
            transcript_text: transcript.text,
            status: 'ready',
          });
          transcriptsFetched++;
        } else {
          transcriptsFailed++;
        }
      } catch (err) {
        if (err instanceof RateLimitError) {
          rateLimited = true;
          transcriptsFailed++;
        } else {
          transcriptsFailed++;
        }
      }

      // 500ms delay between fetches to be respectful
      if (i < resources.length - 1 && !rateLimited) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    return apiSuccess({
      playlist_title: playlist.playlistTitle,
      total_videos: resources.length,
      transcripts_fetched: transcriptsFetched,
      transcripts_pending: transcriptsFailed,
      rate_limited: rateLimited,
      resources: resources.map((r, i) => ({
        id: r.id,
        title: r.title,
        url: r.url,
        status: r.status,
        video_id: playlist.videos[i]?.videoId,
      })),
    }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Playlist import failed';
    console.error('[playlist/import] Error:', message);
    return apiError(message, 500);
  }
}
