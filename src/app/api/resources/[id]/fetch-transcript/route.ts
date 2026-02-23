/**
 * POST /api/resources/:id/fetch-transcript
 *
 * Attempt to auto-fetch a YouTube video's transcript.
 * Used for retry on individual videos after a playlist import.
 */

import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';
import { isFeatureEnabled } from '@/lib/db-feature-flags';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/constants';
import { getResourceById, updateResourceContent, updateResourceStatus } from '@/lib/db-resources';
import { extractVideoId } from '@/lib/youtube/playlist-fetcher';
import { fetchTranscript, RateLimitError } from '@/lib/youtube/transcript-fetcher';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const enabled = await isFeatureEnabled('yt_auto');
    if (!enabled) return apiError('YouTube auto-fetch is not enabled', 403);

    const { id } = await params;
    const resourceId = parseInt(id, 10);
    if (isNaN(resourceId)) return apiError('Invalid resource ID', 400);

    const resource = await getResourceById(resourceId);
    if (!resource) return apiError('Resource not found', 404);

    const owns = await verifyCourseOwnership(resource.course_id, user.id);
    if (!owns) return apiError('Resource not found', 404);

    if (resource.type !== 'youtube') {
      return apiError('Resource is not a YouTube video', 400);
    }

    // Rate limit
    const rateCheck = checkRateLimit('transcript_fetch', RATE_LIMITS.transcript_fetch);
    if (!rateCheck.allowed) {
      return apiError(`Rate limit exceeded. Try again in ${Math.ceil(rateCheck.resetMs / 60000)} minutes`, 429);
    }

    const videoId = extractVideoId(resource.url);
    if (!videoId) {
      return apiError('Could not extract video ID from URL', 400);
    }

    // Mark as fetching
    await updateResourceStatus(resourceId, 'fetching');

    try {
      const transcript = await fetchTranscript(videoId);

      if (transcript) {
        await updateResourceContent(resourceId, {
          transcript_text: transcript.text,
          status: 'ready',
        });
        const updated = await getResourceById(resourceId);
        return apiSuccess(updated);
      } else {
        await updateResourceStatus(resourceId, 'not_fetched');
        return apiError('No transcript available for this video. Try pasting it manually.', 404);
      }
    } catch (err) {
      await updateResourceStatus(resourceId, 'failed');
      if (err instanceof RateLimitError) {
        return apiError('YouTube rate limit hit. Wait 60 seconds and try again.', 429);
      }
      throw err;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Transcript fetch failed';
    console.error('[fetch-transcript] Error:', message);
    return apiError(message, 500);
  }
}
