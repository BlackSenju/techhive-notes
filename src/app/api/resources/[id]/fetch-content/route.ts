import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getResourceById, updateResourceContent, updateResourceStatus } from '@/lib/db-resources';
import { scrapeUrl } from '@/lib/parsers/url-scraper';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/constants';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';
import { isFeatureEnabled } from '@/lib/db-feature-flags';
import { extractVideoId } from '@/lib/youtube/playlist-fetcher';
import { fetchTranscript, RateLimitError } from '@/lib/youtube/transcript-fetcher';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const resourceId = parseInt(id, 10);
  if (isNaN(resourceId)) return apiError('Invalid resource ID', 400);

  const resource = await getResourceById(resourceId);
  if (!resource) return apiError('Resource not found', 404);

  const owns = await verifyCourseOwnership(resource.course_id, user.id);
  if (!owns) return apiError('Resource not found', 404);

  // YouTube: attempt auto-fetch if yt_auto flag is enabled, otherwise manual paste
  if (resource.type === 'youtube') {
    const ytAutoEnabled = await isFeatureEnabled('yt_auto');
    if (!ytAutoEnabled) {
      return apiError('YouTube resources require manual transcript paste', 400);
    }

    const rateCheck = checkRateLimit('transcript_fetch', RATE_LIMITS.transcript_fetch);
    if (!rateCheck.allowed) {
      return apiError(`Rate limit exceeded. Try again in ${Math.ceil(rateCheck.resetMs / 60000)} minutes`, 429);
    }

    const videoId = extractVideoId(resource.url);
    if (!videoId) {
      return apiError('Could not extract video ID from URL', 400);
    }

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
        return apiError('No transcript available. Try pasting it manually.', 404);
      }
    } catch (err) {
      await updateResourceStatus(resourceId, 'failed');
      if (err instanceof RateLimitError) {
        return apiError('YouTube rate limit hit. Wait 60 seconds and try again.', 429);
      }
      const message = err instanceof Error ? err.message : 'Transcript fetch failed';
      return apiError(message, 500);
    }
  }

  // Website: scrape content
  const rateCheck = checkRateLimit('fetch', RATE_LIMITS.fetch);
  if (!rateCheck.allowed) {
    return apiError(`Rate limit exceeded. Try again in ${Math.ceil(rateCheck.resetMs / 1000)}s`, 429);
  }

  // Mark as fetching
  await updateResourceStatus(resourceId, 'fetching');

  try {
    const { title, content } = await scrapeUrl(resource.url);

    await updateResourceContent(resourceId, {
      title: title || resource.title,
      content_text: content,
      status: 'ready',
    });

    const updated = await getResourceById(resourceId);
    return apiSuccess(updated);
  } catch (err) {
    await updateResourceStatus(resourceId, 'failed');
    const message = err instanceof Error ? err.message : 'Failed to fetch content';
    return apiError(message, 500);
  }
}
