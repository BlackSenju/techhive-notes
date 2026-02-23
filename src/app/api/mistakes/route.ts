import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getMistakesByCourse, getMistakesDueForReview } from '@/lib/db-mistakes';

export async function GET(req: NextRequest) {
  const courseId = req.nextUrl.searchParams.get('courseId');
  const dueOnly = req.nextUrl.searchParams.get('due');

  // If requesting due-for-review mistakes across all courses
  if (dueOnly === 'true') {
    const mistakes = await getMistakesDueForReview();
    return apiSuccess(mistakes);
  }

  // Must provide courseId
  if (!courseId) {
    return apiError('courseId query parameter is required', 400);
  }

  const id = parseInt(courseId, 10);
  if (isNaN(id)) return apiError('Invalid courseId', 400);

  const mistakes = await getMistakesByCourse(id);
  return apiSuccess(mistakes);
}
