import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { reviewMistake, deleteMistake, getMistakeById } from '@/lib/db-mistakes';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const mistakeId = parseInt(id, 10);
  if (isNaN(mistakeId)) return apiError('Invalid mistake ID', 400);

  // Verify ownership via course
  const mistake = await getMistakeById(mistakeId);
  if (!mistake) return apiError('Mistake not found', 404);

  const owns = await verifyCourseOwnership(mistake.course_id, user.id);
  if (!owns) return apiError('Mistake not found', 404);

  const updated = await reviewMistake(mistakeId);
  if (!updated) return apiError('Mistake not found', 404);

  return apiSuccess(updated);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const mistakeId = parseInt(id, 10);
  if (isNaN(mistakeId)) return apiError('Invalid mistake ID', 400);

  // Verify ownership via course
  const mistake = await getMistakeById(mistakeId);
  if (!mistake) return apiError('Mistake not found', 404);

  const owns = await verifyCourseOwnership(mistake.course_id, user.id);
  if (!owns) return apiError('Mistake not found', 404);

  const deleted = await deleteMistake(mistakeId);
  if (!deleted) return apiError('Mistake not found', 404);

  return apiSuccess({ deleted: true });
}
