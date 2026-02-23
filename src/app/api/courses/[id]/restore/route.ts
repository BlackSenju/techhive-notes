import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getCourseIncludeDeleted, restoreCourse } from '@/lib/db-courses';
import { getCurrentUser } from '@/lib/auth/helpers';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: RouteContext) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const { id } = await ctx.params;
    const courseId = parseInt(id, 10);
    if (isNaN(courseId)) return apiError('Invalid course ID');

    const course = await getCourseIncludeDeleted(courseId, user.id);
    if (!course) return apiError('Course not found', 404);

    const result = await restoreCourse(courseId, user.id);
    if (!result.success) {
      const status = result.error?.includes('expired') ? 410 : 400;
      return apiError(result.error ?? 'Restore failed', status);
    }

    return apiSuccess({ message: 'Course restored successfully' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to restore course';
    return apiError(message, 500);
  }
}
