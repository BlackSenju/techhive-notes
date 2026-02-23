import { getDb } from './db';
import type { Deadline } from './types';

export async function getDeadlineById(id: number): Promise<Deadline | null> {
  const db = getDb();
  return db.prepare('SELECT * FROM deadlines WHERE id = ?').bind(id).first<Deadline>();
}

export async function getDeadlinesByCourse(courseId: number): Promise<Deadline[]> {
  const db = getDb();
  const { results } = await db.prepare(
    'SELECT * FROM deadlines WHERE course_id = ? ORDER BY due_date ASC',
  ).bind(courseId).all<Deadline>();
  return results;
}

/**
 * Get upcoming deadlines within the next N days.
 * When userId is provided, filters to only that user's courses.
 */
export async function getUpcomingDeadlines(days = 7, userId?: number): Promise<Deadline[]> {
  const db = getDb();

  if (userId !== undefined) {
    const { results } = await db.prepare(`
      SELECT d.* FROM deadlines d
      JOIN courses c ON c.id = d.course_id
      WHERE d.completed = 0
        AND d.due_date >= date('now')
        AND d.due_date <= date('now', '+' || ? || ' days')
        AND c.user_id = ? AND c.deleted_at IS NULL
      ORDER BY d.due_date ASC
    `).bind(days, userId).all<Deadline>();
    return results;
  }

  const { results } = await db.prepare(`
    SELECT * FROM deadlines
    WHERE completed = 0
      AND due_date >= date('now')
      AND due_date <= date('now', '+' || ? || ' days')
    ORDER BY due_date ASC
  `).bind(days).all<Deadline>();
  return results;
}

/**
 * Get overdue (past-due, incomplete) deadlines.
 * When userId is provided, filters to only that user's courses.
 */
export async function getOverdueDeadlines(userId?: number): Promise<Deadline[]> {
  const db = getDb();

  if (userId !== undefined) {
    const { results } = await db.prepare(`
      SELECT d.* FROM deadlines d
      JOIN courses c ON c.id = d.course_id
      WHERE d.completed = 0 AND d.due_date < date('now')
        AND c.user_id = ? AND c.deleted_at IS NULL
      ORDER BY d.due_date ASC
    `).bind(userId).all<Deadline>();
    return results;
  }

  const { results } = await db.prepare(`
    SELECT * FROM deadlines
    WHERE completed = 0 AND due_date < date('now')
    ORDER BY due_date ASC
  `).all<Deadline>();
  return results;
}

export async function createDeadline(input: {
  courseId: number;
  title: string;
  dueDate: string;
  type?: string;
  priority?: string;
  source?: 'manual' | 'ical' | 'syllabus';
}): Promise<Deadline> {
  const db = getDb();
  const result = await db.prepare(`
    INSERT INTO deadlines (course_id, title, due_date, type, priority, source)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(
    input.courseId,
    input.title,
    input.dueDate,
    input.type ?? 'assignment',
    input.priority ?? 'medium',
    input.source ?? 'manual',
  ).run();
  const deadline = await db.prepare('SELECT * FROM deadlines WHERE id = ?')
    .bind(result.meta.last_row_id).first<Deadline>();
  return deadline!;
}

export async function bulkCreateDeadlines(items: Parameters<typeof createDeadline>[0][]): Promise<Deadline[]> {
  const db = getDb();
  const stmts = items.map((item) =>
    db.prepare(`
      INSERT INTO deadlines (course_id, title, due_date, type, priority, source)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      item.courseId, item.title, item.dueDate,
      item.type ?? 'assignment', item.priority ?? 'medium', item.source ?? 'manual',
    ),
  );

  const batchResults = await db.batch(stmts);
  const ids = batchResults.map((r: { meta: { last_row_id: number } }) => Number(r.meta.last_row_id));

  const created: Deadline[] = [];
  for (const id of ids) {
    const d = await db.prepare('SELECT * FROM deadlines WHERE id = ?').bind(id).first<Deadline>();
    if (d) created.push(d);
  }
  return created;
}

export async function toggleDeadlineComplete(id: number): Promise<Deadline | null> {
  const db = getDb();
  const existing = await db.prepare('SELECT * FROM deadlines WHERE id = ?').bind(id).first<Deadline>();
  if (!existing) return null;

  const newCompleted = existing.completed === 1 ? 0 : 1;
  await db.prepare('UPDATE deadlines SET completed = ? WHERE id = ?').bind(newCompleted, id).run();
  return db.prepare('SELECT * FROM deadlines WHERE id = ?').bind(id).first<Deadline>();
}

export async function deleteDeadline(id: number): Promise<boolean> {
  const db = getDb();
  const result = await db.prepare('DELETE FROM deadlines WHERE id = ?').bind(id).run();
  return result.meta.changes > 0;
}
