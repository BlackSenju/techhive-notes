import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { reviewMistake, deleteMistake } from '@/lib/db-mistakes';

export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const mistakeId = parseInt(id, 10);
  if (isNaN(mistakeId)) return apiError('Invalid mistake ID', 400);

  const updated = await reviewMistake(mistakeId);
  if (!updated) return apiError('Mistake not found', 404);

  return apiSuccess(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const mistakeId = parseInt(id, 10);
  if (isNaN(mistakeId)) return apiError('Invalid mistake ID', 400);

  const deleted = await deleteMistake(mistakeId);
  if (!deleted) return apiError('Mistake not found', 404);

  return apiSuccess({ deleted: true });
}
