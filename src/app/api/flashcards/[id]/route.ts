import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getFlashcardById, updateFlashcardReview, deleteFlashcard } from '@/lib/db-flashcards';
import { createMistake } from '@/lib/db-mistakes';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const flashcardId = parseInt(id, 10);
  if (isNaN(flashcardId)) return apiError('Invalid flashcard ID', 400);

  const card = await getFlashcardById(flashcardId);
  if (!card) return apiError('Flashcard not found', 404);

  return apiSuccess(card);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const flashcardId = parseInt(id, 10);
  if (isNaN(flashcardId)) return apiError('Invalid flashcard ID', 400);

  const card = await getFlashcardById(flashcardId);
  if (!card) return apiError('Flashcard not found', 404);

  const body = await req.json();
  const { correct } = body;

  if (typeof correct !== 'boolean') {
    return apiError('correct (boolean) is required', 400);
  }

  const updated = await updateFlashcardReview(flashcardId, correct);

  // If wrong, log to mistake bank
  if (!correct) {
    await createMistake({
      courseId: card.course_id,
      question: card.front,
      correctAnswer: card.back,
      userAnswer: '(marked incorrect)',
      sourceType: 'flashcard',
      sourceId: flashcardId,
    });
  }

  return apiSuccess(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const flashcardId = parseInt(id, 10);
  if (isNaN(flashcardId)) return apiError('Invalid flashcard ID', 400);

  const deleted = await deleteFlashcard(flashcardId);
  if (!deleted) return apiError('Flashcard not found', 404);

  return apiSuccess({ deleted: true });
}
