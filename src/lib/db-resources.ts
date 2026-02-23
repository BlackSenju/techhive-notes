import { getDb } from './db';
import type { Resource } from './types';

export async function getResourcesByCourse(courseId: number): Promise<Resource[]> {
  const db = getDb();
  const { results } = await db.prepare(
    'SELECT * FROM resources WHERE course_id = ? ORDER BY created_at DESC',
  ).bind(courseId).all<Resource>();
  return results;
}

export async function getResourceById(id: number): Promise<Resource | null> {
  const db = getDb();
  return db.prepare('SELECT * FROM resources WHERE id = ?').bind(id).first<Resource>();
}

export async function createResource(input: {
  courseId: number;
  type: 'website' | 'youtube';
  url: string;
  title?: string;
}): Promise<Resource> {
  const db = getDb();
  const result = await db.prepare(`
    INSERT INTO resources (course_id, type, url, title)
    VALUES (?, ?, ?, ?)
  `).bind(input.courseId, input.type, input.url, input.title ?? '').run();
  const resource = await db.prepare('SELECT * FROM resources WHERE id = ?')
    .bind(result.meta.last_row_id).first<Resource>();
  return resource!;
}

export async function updateResourceStatus(
  id: number,
  status: 'not_fetched' | 'fetching' | 'ready' | 'failed',
): Promise<void> {
  const db = getDb();
  await db.prepare('UPDATE resources SET status = ? WHERE id = ?').bind(status, id).run();
}

export async function updateResourceContent(
  id: number,
  fields: { title?: string; content_text?: string; transcript_text?: string; status?: string },
): Promise<void> {
  const db = getDb();
  const sets: string[] = [];
  const values: (string | number)[] = [];

  if (fields.title !== undefined) { sets.push('title = ?'); values.push(fields.title); }
  if (fields.content_text !== undefined) { sets.push('content_text = ?'); values.push(fields.content_text); }
  if (fields.transcript_text !== undefined) { sets.push('transcript_text = ?'); values.push(fields.transcript_text); }
  if (fields.status !== undefined) { sets.push('status = ?'); values.push(fields.status); }

  if (sets.length === 0) return;
  values.push(id);

  await db.prepare(`UPDATE resources SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...values).run();
}

export async function bulkCreateResources(items: {
  courseId: number;
  type: 'website' | 'youtube';
  url: string;
  title?: string;
}[]): Promise<Resource[]> {
  const db = getDb();
  const stmts = items.map((item) =>
    db.prepare(`
      INSERT INTO resources (course_id, type, url, title)
      VALUES (?, ?, ?, ?)
    `).bind(item.courseId, item.type, item.url, item.title ?? ''),
  );

  const batchResults = await db.batch(stmts);
  const ids = batchResults.map((r: { meta: { last_row_id: number } }) => Number(r.meta.last_row_id));

  const created: Resource[] = [];
  for (const id of ids) {
    const r = await db.prepare('SELECT * FROM resources WHERE id = ?').bind(id).first<Resource>();
    if (r) created.push(r);
  }
  return created;
}

export async function deleteResource(id: number): Promise<boolean> {
  const db = getDb();
  await db.batch([
    db.prepare('DELETE FROM notes WHERE source_type = ? AND source_id = ?').bind('resource', id),
    db.prepare('DELETE FROM flashcards WHERE source_type = ? AND source_id = ?').bind('resource', id),
  ]);
  const result = await db.prepare('DELETE FROM resources WHERE id = ?').bind(id).run();
  return result.meta.changes > 0;
}
