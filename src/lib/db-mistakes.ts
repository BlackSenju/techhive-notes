import { getDb } from './db';
import type { Mistake } from './types';

export async function getMistakeById(id: number): Promise<Mistake | null> {
  const db = getDb();
  return db.prepare('SELECT * FROM mistakes WHERE id = ?').bind(id).first<Mistake>();
}

export async function getMistakesByCourse(courseId: number): Promise<Mistake[]> {
  const db = getDb();
  const { results } = await db.prepare(
    'SELECT * FROM mistakes WHERE course_id = ? ORDER BY created_at DESC',
  ).bind(courseId).all<Mistake>();
  return results;
}

export async function getMistakesDueForReview(userId?: number): Promise<Mistake[]> {
  const db = getDb();
  if (userId !== undefined) {
    const { results } = await db.prepare(`
      SELECT m.* FROM mistakes m
      JOIN courses c ON c.id = m.course_id
      WHERE m.next_review IS NOT NULL AND m.next_review <= datetime('now')
        AND c.user_id = ? AND c.deleted_at IS NULL
      ORDER BY m.next_review ASC
    `).bind(userId).all<Mistake>();
    return results;
  }
  const { results } = await db.prepare(`
    SELECT * FROM mistakes
    WHERE next_review IS NOT NULL AND next_review <= datetime('now')
    ORDER BY next_review ASC
  `).all<Mistake>();
  return results;
}

export async function createMistake(input: {
  courseId: number;
  question: string;
  correctAnswer: string;
  userAnswer: string;
  whyMissed?: string;
  ruleLesson?: string;
  sourceType?: 'quiz' | 'flashcard';
  sourceId?: number;
}): Promise<Mistake> {
  const db = getDb();
  const result = await db.prepare(`
    INSERT INTO mistakes (course_id, question, correct_answer, user_answer, why_missed, rule_lesson, source_type, source_id, next_review)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '+1 day'))
  `).bind(
    input.courseId,
    input.question,
    input.correctAnswer,
    input.userAnswer,
    input.whyMissed ?? '',
    input.ruleLesson ?? '',
    input.sourceType ?? null,
    input.sourceId ?? null,
  ).run();
  const mistake = await db.prepare('SELECT * FROM mistakes WHERE id = ?')
    .bind(result.meta.last_row_id).first<Mistake>();
  return mistake!;
}

export async function reviewMistake(id: number): Promise<Mistake | null> {
  const db = getDb();
  const existing = await db.prepare('SELECT * FROM mistakes WHERE id = ?').bind(id).first<Mistake>();
  if (!existing) return null;

  // Spaced repetition intervals: 1, 3, 7, 14, 30 days
  const intervals = [1, 3, 7, 14, 30];
  const nextIdx = Math.min(existing.reviewed_count, intervals.length - 1);
  const days = intervals[nextIdx];

  await db.prepare(`
    UPDATE mistakes
    SET reviewed_count = reviewed_count + 1,
        next_review = datetime('now', '+' || ? || ' days')
    WHERE id = ?
  `).bind(String(days), id).run();

  return db.prepare('SELECT * FROM mistakes WHERE id = ?').bind(id).first<Mistake>();
}

export async function deleteMistake(id: number): Promise<boolean> {
  const db = getDb();
  const result = await db.prepare('DELETE FROM mistakes WHERE id = ?').bind(id).run();
  return result.meta.changes > 0;
}
