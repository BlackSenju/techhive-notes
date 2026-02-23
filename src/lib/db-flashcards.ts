import { getDb } from './db';
import type { Flashcard } from './types';

export async function getFlashcardsByCourse(courseId: number): Promise<Flashcard[]> {
  const db = getDb();
  const { results } = await db.prepare(
    'SELECT * FROM flashcards WHERE course_id = ? ORDER BY created_at DESC',
  ).bind(courseId).all<Flashcard>();
  return results;
}

export async function getFlashcardById(id: number): Promise<Flashcard | null> {
  const db = getDb();
  return db.prepare('SELECT * FROM flashcards WHERE id = ?').bind(id).first<Flashcard>();
}

export async function createFlashcard(input: {
  courseId: number;
  sourceType: 'file' | 'resource' | 'course';
  sourceId: number | null;
  front: string;
  back: string;
  citationsJson?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
}): Promise<Flashcard> {
  const db = getDb();
  const result = await db.prepare(`
    INSERT INTO flashcards (course_id, source_type, source_id, front, back, citations_json, difficulty)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(
    input.courseId,
    input.sourceType,
    input.sourceId,
    input.front,
    input.back,
    input.citationsJson ?? '[]',
    input.difficulty ?? 'medium',
  ).run();
  const card = await db.prepare('SELECT * FROM flashcards WHERE id = ?')
    .bind(result.meta.last_row_id).first<Flashcard>();
  return card!;
}

export async function bulkCreateFlashcards(cards: Parameters<typeof createFlashcard>[0][]): Promise<Flashcard[]> {
  const db = getDb();
  const stmts = cards.map((card) =>
    db.prepare(`
      INSERT INTO flashcards (course_id, source_type, source_id, front, back, citations_json, difficulty)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      card.courseId, card.sourceType, card.sourceId,
      card.front, card.back,
      card.citationsJson ?? '[]', card.difficulty ?? 'medium',
    ),
  );

  const batchResults = await db.batch(stmts);
  const ids = batchResults.map((r: { meta: { last_row_id: number } }) => Number(r.meta.last_row_id));

  // Fetch all created flashcards
  const created: Flashcard[] = [];
  for (const id of ids) {
    const card = await db.prepare('SELECT * FROM flashcards WHERE id = ?').bind(id).first<Flashcard>();
    if (card) created.push(card);
  }
  return created;
}

export async function updateFlashcardReview(
  id: number,
  correct: boolean,
): Promise<Flashcard | null> {
  const db = getDb();
  const field = correct ? 'times_correct' : 'times_wrong';
  await db.prepare(`
    UPDATE flashcards
    SET ${field} = ${field} + 1, last_reviewed = datetime('now')
    WHERE id = ?
  `).bind(id).run();
  return db.prepare('SELECT * FROM flashcards WHERE id = ?').bind(id).first<Flashcard>();
}

export async function deleteFlashcard(id: number): Promise<boolean> {
  const db = getDb();
  const result = await db.prepare('DELETE FROM flashcards WHERE id = ?').bind(id).run();
  return result.meta.changes > 0;
}
