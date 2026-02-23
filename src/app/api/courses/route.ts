import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getCourses, createCourse } from '@/lib/db-courses';
import { getCurrentUser } from '@/lib/auth/helpers';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const courses = await getCourses(user.id);
    return apiSuccess(courses);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch courses';
    return apiError(message, 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const body = await req.json();
    const { name, description, color } = body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return apiError('Course name is required');
    }
    if (name.length > 200) {
      return apiError('Course name must be 200 characters or less');
    }

    const course = await createCourse(user.id, {
      name: name.trim(),
      description: typeof description === 'string' ? description.trim() : undefined,
      color: typeof color === 'string' ? color : undefined,
    });

    return apiSuccess(course, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create course';
    return apiError(message, 500);
  }
}
