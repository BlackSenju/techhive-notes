import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { toggleDeadlineComplete, deleteDeadline, getDeadlineById } from '@/lib/db-deadlines';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const deadlineId = parseInt(id, 10);
  if (isNaN(deadlineId)) return apiError('Invalid deadline ID', 400);

  const deadline = await getDeadlineById(deadlineId);
  if (!deadline) return apiError('Deadline not found', 404);

  const owns = await verifyCourseOwnership(deadline.course_id, user.id);
  if (!owns) return apiError('Deadline not found', 404);

  const updated = await toggleDeadlineComplete(deadlineId);
  if (!updated) return apiError('Deadline not found', 404);

  return apiSuccess(updated);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const deadlineId = parseInt(id, 10);
  if (isNaN(deadlineId)) return apiError('Invalid deadline ID', 400);

  const deadline = await getDeadlineById(deadlineId);
  if (!deadline) return apiError('Deadline not found', 404);

  const owns = await verifyCourseOwnership(deadline.course_id, user.id);
  if (!owns) return apiError('Deadline not found', 404);

  const deleted = await deleteDeadline(deadlineId);
  if (!deleted) return apiError('Deadline not found', 404);

  return apiSuccess({ deleted: true });
}
