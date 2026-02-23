import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getQuizById, getAttemptsByQuiz, createAttempt } from '@/lib/db-quizzes';
import { createMistake } from '@/lib/db-mistakes';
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

  const attempts = await getAttemptsByQuiz(quizId);
  return apiSuccess(attempts);
}

export async function POST(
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

  const body = await req.json();
  const { answers } = body;

  if (!answers || !Array.isArray(answers)) {
    return apiError('Answers array is required', 400);
  }

  // Parse quiz questions
  const questions = JSON.parse(quiz.questions_json);
  const totalQuestions = questions.length;

  // Score and identify mistakes
  let score = 0;
  const mistakes: Array<{
    question: string;
    correct_answer: string;
    user_answer: string;
  }> = [];

  for (let i = 0; i < totalQuestions; i++) {
    const q = questions[i];
    const userAnswer = answers[i] ?? '';

    // Normalize for comparison
    const correctNorm = (q.correct_answer ?? '').trim().toLowerCase();
    const userNorm = (typeof userAnswer === 'string' ? userAnswer : String(userAnswer)).trim().toLowerCase();

    if (correctNorm === userNorm) {
      score++;
    } else {
      mistakes.push({
        question: q.question,
        correct_answer: q.correct_answer,
        user_answer: typeof userAnswer === 'string' ? userAnswer : String(userAnswer),
      });
    }
  }

  // Record attempt
  const attempt = await createAttempt({
    quizId,
    score,
    totalQuestions,
    answersJson: JSON.stringify(answers),
  });

  // Log mistakes to mistake bank
  for (const m of mistakes) {
    await createMistake({
      courseId: quiz.course_id,
      question: m.question,
      correctAnswer: m.correct_answer,
      userAnswer: m.user_answer,
      sourceType: 'quiz',
      sourceId: quizId,
    });
  }

  return apiSuccess({
    attempt,
    score,
    totalQuestions,
    mistakeCount: mistakes.length,
  }, 201);
}
