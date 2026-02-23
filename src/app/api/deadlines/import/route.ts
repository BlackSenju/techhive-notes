import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { bulkCreateDeadlines } from '@/lib/db-deadlines';
import { parseIcs } from '@/lib/parsers/ics-parser';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/constants';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  // Rate limit
  const rateCheck = checkRateLimit('import', RATE_LIMITS.import);
  if (!rateCheck.allowed) {
    return apiError(`Rate limit exceeded. Try again in ${Math.ceil(rateCheck.resetMs / 1000)}s`, 429);
  }

  const body = await req.json();
  const { course_id, ics_content } = body;

  if (!course_id) return apiError('course_id is required', 400);
  if (!ics_content || typeof ics_content !== 'string') {
    return apiError('ics_content is required', 400);
  }

  const courseId = parseInt(course_id, 10);
  if (isNaN(courseId)) return apiError('Invalid course_id', 400);

  const owns = await verifyCourseOwnership(courseId, user.id);
  if (!owns) return apiError('Course not found', 404);

  const events = parseIcs(ics_content);

  if (events.length === 0) {
    return apiError('No events found in ICS content', 400);
  }

  const deadlines = await bulkCreateDeadlines(
    events.map((event) => ({
      courseId,
      title: event.summary,
      dueDate: event.dtstart,
      type: 'assignment',
      priority: 'medium',
      source: 'ical' as const,
    })),
  );

  return apiSuccess({ imported: deadlines.length, deadlines }, 201);
}
