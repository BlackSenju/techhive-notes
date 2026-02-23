import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getQuizById, deleteQuiz } from '@/lib/db-quizzes';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const quizId = parseInt(id, 10);
  if (isNaN(quizId)) return apiError('Invalid quiz ID', 400);

  const quiz = await getQuizById(quizId);
  if (!quiz) return apiError('Quiz not found', 404);

  return apiSuccess(quiz);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const quizId = parseInt(id, 10);
  if (isNaN(quizId)) return apiError('Invalid quiz ID', 400);

  const deleted = await deleteQuiz(quizId);
  if (!deleted) return apiError('Quiz not found', 404);

  return apiSuccess({ deleted: true });
}
