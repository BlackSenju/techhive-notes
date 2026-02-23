import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getQuizzesByCourse, createQuiz } from '@/lib/db-quizzes';
import { getCourseById } from '@/lib/db-courses';
import { getFilesByCourse } from '@/lib/db-files';
import { getResourcesByCourse } from '@/lib/db-resources';
import { generateQuiz } from '@/lib/ai/quiz-generator';
import { checkAndIncrementAi } from '@/lib/db-ai-state';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS, QUIZ_TYPES } from '@/lib/constants';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';
import type { SourceMaterial } from '@/lib/ai/grounded-generation';
import type { QuizType } from '@/lib/constants';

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

  const quizzes = await getQuizzesByCourse(courseId);
  return apiSuccess(quizzes);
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
  const { quiz_type } = body;

  if (!QUIZ_TYPES.includes(quiz_type)) {
    return apiError(`Invalid quiz type. Must be one of: ${QUIZ_TYPES.join(', ')}`, 400);
  }

  // Rate limit
  const rateCheck = checkRateLimit('generate', RATE_LIMITS.generate);
  if (!rateCheck.allowed) {
    return apiError(`Rate limit exceeded. Try again in ${Math.ceil(rateCheck.resetMs / 1000)}s`, 429);
  }

  // AI daily cap
  const aiCheck = await checkAndIncrementAi();
  if (!aiCheck.allowed) {
    return apiError(`Daily AI limit reached (${aiCheck.cap}/day). Resets at midnight.`, 429);
  }

  // Gather sources
  const sources: SourceMaterial[] = [];
  const files = await getFilesByCourse(courseId);
  const resources = await getResourcesByCourse(courseId);

  for (const file of files) {
    if (file.extracted_text) {
      sources.push({ id: file.id, type: 'file', name: file.original_name, content: file.extracted_text });
    }
  }
  for (const resource of resources) {
    const text = resource.content_text || resource.transcript_text;
    if (text) {
      sources.push({ id: resource.id, type: 'resource', name: resource.title || resource.url, content: text });
    }
  }

  if (sources.length === 0) {
    return apiError('No source materials with content found.', 400);
  }

  try {
    const result = await generateQuiz(sources, quiz_type as QuizType);

    const course = await getCourseById(courseId, user.id);

    const quiz = await createQuiz({
      courseId,
      title: `${quiz_type.replace('_', ' ')} — ${course?.name ?? 'Course'}`,
      quizType: quiz_type,
      questionsJson: JSON.stringify(result.questions),
      citationsJson: JSON.stringify(result.citations),
    });

    return apiSuccess({ quiz, remaining: aiCheck.remaining }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Quiz generation failed';
    return apiError(message, 500);
  }
}
