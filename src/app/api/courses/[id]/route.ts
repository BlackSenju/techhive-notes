import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getCourseById, updateCourse, softDeleteCourse } from '@/lib/db-courses';
import { getCurrentUser } from '@/lib/auth/helpers';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: RouteContext) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const { id } = await ctx.params;
    const courseId = parseInt(id, 10);
    if (isNaN(courseId)) return apiError('Invalid course ID');

    const course = await getCourseById(courseId, user.id);
    if (!course) return apiError('Course not found', 404);

    return apiSuccess(course);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch course';
    return apiError(message, 500);
  }
}

export async function PATCH(req: NextRequest, ctx: RouteContext) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const { id } = await ctx.params;
    const courseId = parseInt(id, 10);
    if (isNaN(courseId)) return apiError('Invalid course ID');

    const body = await req.json();
    const { name, description, color } = body;

    if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0)) {
      return apiError('Course name cannot be empty');
    }
    if (name && name.length > 200) {
      return apiError('Course name must be 200 characters or less');
    }

    const updated = await updateCourse(courseId, user.id, {
      name: typeof name === 'string' ? name.trim() : undefined,
      description: typeof description === 'string' ? description.trim() : undefined,
      color: typeof color === 'string' ? color : undefined,
    });

    if (!updated) return apiError('Course not found', 404);
    return apiSuccess(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update course';
    return apiError(message, 500);
  }
}

export async function DELETE(req: NextRequest, ctx: RouteContext) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const { id } = await ctx.params;
    const courseId = parseInt(id, 10);
    if (isNaN(courseId)) return apiError('Invalid course ID');

    const deleted = await softDeleteCourse(courseId, user.id);
    if (!deleted) return apiError('Course not found', 404);

    return apiSuccess({ message: 'Course moved to trash. Restore within 24 hours.' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete course';
    return apiError(message, 500);
  }
}
