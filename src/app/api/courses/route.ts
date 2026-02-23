import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getCourses, createCourse } from '@/lib/db-courses';

export async function GET() {
  try {
    const courses = await getCourses();
    return apiSuccess(courses);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch courses';
    return apiError(message, 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, description, color } = body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return apiError('Course name is required');
    }
    if (name.length > 200) {
      return apiError('Course name must be 200 characters or less');
    }

    const course = await createCourse({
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
