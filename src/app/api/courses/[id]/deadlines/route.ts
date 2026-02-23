import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getDeadlinesByCourse, createDeadline } from '@/lib/db-deadlines';
import { EVENT_TYPES, PRIORITY_LEVELS } from '@/lib/constants';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const courseId = parseInt(id, 10);
  if (isNaN(courseId)) return apiError('Invalid course ID', 400);

  const owns = await verifyCourseOwnership(courseId, user.id);
  if (!owns) return apiError('Course not found', 404);

  const deadlines = await getDeadlinesByCourse(courseId);
  return apiSuccess(deadlines);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const courseId = parseInt(id, 10);
  if (isNaN(courseId)) return apiError('Invalid course ID', 400);

  const owns = await verifyCourseOwnership(courseId, user.id);
  if (!owns) return apiError('Course not found', 404);

  const body = await req.json();
  const { title, due_date, type, priority } = body;

  if (!title || typeof title !== 'string') {
    return apiError('Title is required', 400);
  }
  if (!due_date || typeof due_date !== 'string') {
    return apiError('Due date is required (YYYY-MM-DD)', 400);
  }

  // Validate date format
  if (!/^\d{4}-\d{2}-\d{2}/.test(due_date)) {
    return apiError('Due date must be YYYY-MM-DD format', 400);
  }

  const deadline = await createDeadline({
    courseId,
    title: title.trim(),
    dueDate: due_date,
    type: EVENT_TYPES.includes(type) ? type : 'assignment',
    priority: PRIORITY_LEVELS.includes(priority) ? priority : 'medium',
    source: 'manual',
  });

  return apiSuccess(deadline, 201);
}
