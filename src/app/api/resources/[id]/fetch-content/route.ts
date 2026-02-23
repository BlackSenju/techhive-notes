import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getResourceById, updateResourceContent, updateResourceStatus } from '@/lib/db-resources';
import { scrapeUrl } from '@/lib/parsers/url-scraper';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/constants';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';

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

  if (resource.type === 'youtube') {
    return apiError('YouTube resources require manual transcript paste', 400);
  }

  // Rate limit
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
