import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getQuizById, deleteQuiz } from '@/lib/db-quizzes';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const quizId = parseInt(id, 10);
  if (isNaN(quizId)) return apiError('Invalid quiz ID', 400);

  const quiz = await getQuizById(quizId);
  if (!quiz) return apiError('Quiz not found', 404);

  const owns = await verifyCourseOwnership(quiz.course_id, user.id);
  if (!owns) return apiError('Quiz not found', 404);

  return apiSuccess(quiz);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const quizId = parseInt(id, 10);
  if (isNaN(quizId)) return apiError('Invalid quiz ID', 400);

  const quiz = await getQuizById(quizId);
  if (!quiz) return apiError('Quiz not found', 404);

  const owns = await verifyCourseOwnership(quiz.course_id, user.id);
  if (!owns) return apiError('Quiz not found', 404);

  const deleted = await deleteQuiz(quizId);
  if (!deleted) return apiError('Quiz not found', 404);

  return apiSuccess({ deleted: true });
}
