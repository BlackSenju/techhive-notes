/**
 * POST /api/courses/:id/syllabus/parse
 *
 * Accepts syllabus text (from an uploaded file's extracted_text or direct paste)
 * and returns AI-parsed deadlines + topics for user review.
 *
 * This does NOT save anything — it returns a preview for the user to approve.
 */

import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';
import { isFeatureEnabled } from '@/lib/db-feature-flags';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/constants';
import { parseSyllabus } from '@/lib/ai/syllabus-parser';
import { checkAndIncrementAi } from '@/lib/db-ai-state';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    // Feature flag check
    const enabled = await isFeatureEnabled('syllabus_ai');
    if (!enabled) return apiError('Syllabus parsing is not enabled', 403);

    const { id } = await params;
    const courseId = parseInt(id, 10);
    if (isNaN(courseId)) return apiError('Invalid course ID', 400);

    const owns = await verifyCourseOwnership(courseId, user.id);
    if (!owns) return apiError('Course not found', 404);

    // Rate limit
    const rateCheck = checkRateLimit('syllabus_parse', RATE_LIMITS.syllabus_parse);
    if (!rateCheck.allowed) {
      return apiError(`Rate limit exceeded. Try again in ${Math.ceil(rateCheck.resetMs / 60000)} minutes`, 429);
    }

    // AI quota check
    const aiCheck = await checkAndIncrementAi();
    if (!aiCheck.allowed) {
      return apiError('Daily AI usage limit reached. Try again tomorrow.', 429);
    }

    // Parse request body
    let body: { text?: string };
    try {
      body = await req.json();
    } catch {
      return apiError('Invalid request body', 400);
    }

    const { text } = body;
    if (!text || text.trim().length < 50) {
      return apiError('Syllabus text is too short (minimum 50 characters)', 400);
    }

    // Parse with AI
    const result = await parseSyllabus(text);

    return apiSuccess({
      course_name: result.course_name,
      topics: result.topics,
      deadlines: result.deadlines,
      warnings: result.warnings,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Syllabus parsing failed';
    console.error('[syllabus/parse] Error:', message);
    return apiError(message, 500);
  }
}
