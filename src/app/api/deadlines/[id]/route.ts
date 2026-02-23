import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { toggleDeadlineComplete, deleteDeadline } from '@/lib/db-deadlines';

export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const deadlineId = parseInt(id, 10);
  if (isNaN(deadlineId)) return apiError('Invalid deadline ID', 400);

  const updated = await toggleDeadlineComplete(deadlineId);
  if (!updated) return apiError('Deadline not found', 404);

  return apiSuccess(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const deadlineId = parseInt(id, 10);
  if (isNaN(deadlineId)) return apiError('Invalid deadline ID', 400);

  const deleted = await deleteDeadline(deadlineId);
  if (!deleted) return apiError('Deadline not found', 404);

  return apiSuccess({ deleted: true });
}
