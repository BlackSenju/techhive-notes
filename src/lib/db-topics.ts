import { getDb } from './db';
import type { Topic } from './types';

export async function getTopicsByCourse(courseId: number): Promise<Topic[]> {
  const db = getDb();
  const { results } = await db.prepare(
    'SELECT * FROM topics WHERE course_id = ? ORDER BY week_number ASC, name ASC',
  ).bind(courseId).all<Topic>();
  return results;
}

export async function getTopicById(id: number): Promise<Topic | null> {
  const db = getDb();
  return db.prepare('SELECT * FROM topics WHERE id = ?').bind(id).first<Topic>();
}

export async function createTopic(input: {
  courseId: number;
  name: string;
  weekNumber?: number | null;
  dateRangeStart?: string | null;
  dateRangeEnd?: string | null;
}): Promise<Topic> {
  const db = getDb();
  const result = await db.prepare(`
    INSERT INTO topics (course_id, name, week_number, date_range_start, date_range_end)
    VALUES (?, ?, ?, ?, ?)
  `).bind(
    input.courseId,
    input.name,
    input.weekNumber ?? null,
    input.dateRangeStart ?? null,
    input.dateRangeEnd ?? null,
  ).run();
  const topic = await db.prepare('SELECT * FROM topics WHERE id = ?')
    .bind(result.meta.last_row_id).first<Topic>();
  return topic!;
}

export async function bulkCreateTopics(items: Parameters<typeof createTopic>[0][]): Promise<Topic[]> {
  const db = getDb();
  const stmts = items.map((item) =>
    db.prepare(`
      INSERT INTO topics (course_id, name, week_number, date_range_start, date_range_end)
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      item.courseId, item.name,
      item.weekNumber ?? null, item.dateRangeStart ?? null, item.dateRangeEnd ?? null,
    ),
  );

  const batchResults = await db.batch(stmts);
  const ids = batchResults.map((r: { meta: { last_row_id: number } }) => Number(r.meta.last_row_id));

  const created: Topic[] = [];
  for (const id of ids) {
    const t = await db.prepare('SELECT * FROM topics WHERE id = ?').bind(id).first<Topic>();
    if (t) created.push(t);
  }
  return created;
}

export async function deleteTopic(id: number): Promise<boolean> {
  const db = getDb();
  // Unlink files and resources from this topic first
  await db.batch([
    db.prepare('UPDATE files SET topic_id = NULL WHERE topic_id = ?').bind(id),
    db.prepare('UPDATE resources SET topic_id = NULL WHERE topic_id = ?').bind(id),
  ]);
  const result = await db.prepare('DELETE FROM topics WHERE id = ?').bind(id).run();
  return result.meta.changes > 0;
}

export async function deleteTopicsByCourse(courseId: number): Promise<number> {
  const db = getDb();
  // Unlink files and resources first
  const topics = await getTopicsByCourse(courseId);
  if (topics.length === 0) return 0;
  const topicIds = topics.map((t) => t.id);
  for (const tid of topicIds) {
    await db.batch([
      db.prepare('UPDATE files SET topic_id = NULL WHERE topic_id = ?').bind(tid),
      db.prepare('UPDATE resources SET topic_id = NULL WHERE topic_id = ?').bind(tid),
    ]);
  }
  const result = await db.prepare('DELETE FROM topics WHERE course_id = ?').bind(courseId).run();
  return result.meta.changes;
}
