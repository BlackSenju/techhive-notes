import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getFlashcardsByCourse, bulkCreateFlashcards } from '@/lib/db-flashcards';
import { getCourseById } from '@/lib/db-courses';
import { getFilesByCourse } from '@/lib/db-files';
import { getResourcesByCourse } from '@/lib/db-resources';
import { generateFlashcards } from '@/lib/ai/flashcard-generator';
import { checkAndIncrementAi } from '@/lib/db-ai-state';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/constants';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';
import type { SourceMaterial } from '@/lib/ai/grounded-generation';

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

  const flashcards = await getFlashcardsByCourse(courseId);
  return apiSuccess(flashcards);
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

  // Gather all source materials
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
    return apiError('No source materials with content found. Upload files or add resources first.', 400);
  }

  try {
    const result = await generateFlashcards(sources);

    const cards = await bulkCreateFlashcards(
      result.flashcards.map((fc) => ({
        courseId,
        sourceType: 'course' as const,
        sourceId: courseId,
        front: fc.front,
        back: fc.back,
        citationsJson: JSON.stringify(fc.citations),
        difficulty: fc.difficulty,
      })),
    );

    return apiSuccess({ flashcards: cards, remaining: aiCheck.remaining }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Flashcard generation failed';
    return apiError(message, 500);
  }
}
