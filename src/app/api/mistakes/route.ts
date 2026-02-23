import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getMistakesByCourse, getMistakesDueForReview } from '@/lib/db-mistakes';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const courseId = req.nextUrl.searchParams.get('courseId');
  const dueOnly = req.nextUrl.searchParams.get('due');

  // If requesting due-for-review mistakes across all courses for this user
  if (dueOnly === 'true') {
    const mistakes = await getMistakesDueForReview(user.id);
    return apiSuccess(mistakes);
  }

  // Must provide courseId
  if (!courseId) {
    return apiError('courseId query parameter is required', 400);
  }

  const id = parseInt(courseId, 10);
  if (isNaN(id)) return apiError('Invalid courseId', 400);

  const owns = await verifyCourseOwnership(id, user.id);
  if (!owns) return apiError('Course not found', 404);

  const mistakes = await getMistakesByCourse(id);
  return apiSuccess(mistakes);
}
