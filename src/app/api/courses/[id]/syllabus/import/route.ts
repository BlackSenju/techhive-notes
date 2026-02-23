/**
 * POST /api/courses/:id/syllabus/import
 *
 * Accepts approved deadlines + topics from the syllabus preview step
 * and bulk-inserts them into the database.
 */

import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership, getDb } from '@/lib/db';
import { isFeatureEnabled } from '@/lib/db-feature-flags';
import { bulkCreateDeadlines } from '@/lib/db-deadlines';
import { bulkCreateTopics } from '@/lib/db-topics';
import type { ParsedDeadline, ParsedTopic } from '@/lib/ai/syllabus-parser';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const enabled = await isFeatureEnabled('syllabus_ai');
    if (!enabled) return apiError('Syllabus parsing is not enabled', 403);

    const { id } = await params;
    const courseId = parseInt(id, 10);
    if (isNaN(courseId)) return apiError('Invalid course ID', 400);

    const owns = await verifyCourseOwnership(courseId, user.id);
    if (!owns) return apiError('Course not found', 404);

    let body: { deadlines?: ParsedDeadline[]; topics?: ParsedTopic[] };
    try {
      body = await req.json();
    } catch {
      return apiError('Invalid request body', 400);
    }

    const { deadlines = [], topics = [] } = body;

    // Validate limits
    if (deadlines.length > 100) return apiError('Too many deadlines (max 100)', 400);
    if (topics.length > 50) return apiError('Too many topics (max 50)', 400);

    // Bulk-insert topics
    let createdTopics: Awaited<ReturnType<typeof bulkCreateTopics>> = [];
    if (topics.length > 0) {
      createdTopics = await bulkCreateTopics(
        topics.map((t) => ({
          courseId,
          name: t.name,
          weekNumber: t.week_number,
          dateRangeStart: t.date_range_start,
          dateRangeEnd: t.date_range_end,
        })),
      );
    }

    // Bulk-insert deadlines with source='syllabus'
    let createdDeadlines: Awaited<ReturnType<typeof bulkCreateDeadlines>> = [];
    if (deadlines.length > 0) {
      createdDeadlines = await bulkCreateDeadlines(
        deadlines.map((d) => ({
          courseId,
          title: d.title,
          dueDate: d.due_date,
          type: d.type,
          priority: d.priority,
          source: 'syllabus' as const,
        })),
      );
    }

    // Mark course as syllabus-parsed
    const db = getDb();
    await db.prepare('UPDATE courses SET syllabus_parsed = 1 WHERE id = ?').bind(courseId).run();

    return apiSuccess({
      topics_created: createdTopics.length,
      deadlines_created: createdDeadlines.length,
      topics: createdTopics,
      deadlines: createdDeadlines,
    }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Import failed';
    console.error('[syllabus/import] Error:', message);
    return apiError(message, 500);
  }
}
