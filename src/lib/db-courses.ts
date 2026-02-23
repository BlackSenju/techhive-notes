import { getDb } from './db';
import type { Course, CourseWithCounts, CreateCourseInput, UpdateCourseInput } from './types';

export async function getCourses(userId: number): Promise<CourseWithCounts[]> {
  const db = getDb();
  const { results } = await db.prepare(`
    SELECT
      c.*,
      (SELECT COUNT(*) FROM files f WHERE f.course_id = c.id) AS file_count,
      (SELECT COUNT(*) FROM resources r WHERE r.course_id = c.id) AS resource_count,
      (SELECT COUNT(*) FROM notes n WHERE n.course_id = c.id) AS note_count,
      (SELECT COUNT(*) FROM flashcards fc WHERE fc.course_id = c.id) AS flashcard_count,
      (SELECT COUNT(*) FROM quizzes q WHERE q.course_id = c.id) AS quiz_count,
      (SELECT COUNT(*) FROM deadlines d WHERE d.course_id = c.id) AS deadline_count,
      (SELECT COUNT(*) FROM deadlines d
        WHERE d.course_id = c.id
        AND d.completed = 0
        AND d.due_date >= date('now')
        AND d.due_date <= date('now', '+7 days')
      ) AS upcoming_deadlines
    FROM courses c
    WHERE c.user_id = ? AND c.deleted_at IS NULL
    ORDER BY c.updated_at DESC
  `).bind(userId).all<CourseWithCounts>();
  return results;
}

export async function getCourseById(id: number, userId: number): Promise<CourseWithCounts | null> {
  const db = getDb();
  const row = await db.prepare(`
    SELECT
      c.*,
      (SELECT COUNT(*) FROM files f WHERE f.course_id = c.id) AS file_count,
      (SELECT COUNT(*) FROM resources r WHERE r.course_id = c.id) AS resource_count,
      (SELECT COUNT(*) FROM notes n WHERE n.course_id = c.id) AS note_count,
      (SELECT COUNT(*) FROM flashcards fc WHERE fc.course_id = c.id) AS flashcard_count,
      (SELECT COUNT(*) FROM quizzes q WHERE q.course_id = c.id) AS quiz_count,
      (SELECT COUNT(*) FROM deadlines d WHERE d.course_id = c.id) AS deadline_count,
      (SELECT COUNT(*) FROM deadlines d
        WHERE d.course_id = c.id
        AND d.completed = 0
        AND d.due_date >= date('now')
        AND d.due_date <= date('now', '+7 days')
      ) AS upcoming_deadlines
    FROM courses c
    WHERE c.id = ? AND c.user_id = ? AND c.deleted_at IS NULL
  `).bind(id, userId).first<CourseWithCounts>();
  return row;
}

export async function getCourseIncludeDeleted(id: number, userId: number): Promise<Course | null> {
  const db = getDb();
  return db.prepare('SELECT * FROM courses WHERE id = ? AND user_id = ?')
    .bind(id, userId).first<Course>();
}

export async function createCourse(userId: number, input: CreateCourseInput): Promise<Course> {
  const db = getDb();
  const result = await db.prepare(`
    INSERT INTO courses (user_id, name, description, color)
    VALUES (?, ?, ?, ?)
  `).bind(
    userId,
    input.name,
    input.description ?? '',
    input.color ?? '#4f46e5',
  ).run();
  const course = await db.prepare('SELECT * FROM courses WHERE id = ?')
    .bind(result.meta.last_row_id).first<Course>();
  return course!;
}

export async function updateCourse(id: number, userId: number, input: UpdateCourseInput): Promise<Course | null> {
  const db = getDb();
  const existing = await db.prepare('SELECT * FROM courses WHERE id = ? AND user_id = ? AND deleted_at IS NULL')
    .bind(id, userId).first<Course>();
  if (!existing) return null;

  const updated = {
    name: input.name ?? existing.name,
    description: input.description ?? existing.description,
    color: input.color ?? existing.color,
  };

  await db.prepare(`
    UPDATE courses
    SET name = ?, description = ?, color = ?, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).bind(updated.name, updated.description, updated.color, id, userId).run();

  return db.prepare('SELECT * FROM courses WHERE id = ?').bind(id).first<Course>();
}

export async function softDeleteCourse(id: number, userId: number): Promise<boolean> {
  const db = getDb();
  const result = await db.prepare(`
    UPDATE courses SET deleted_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ? AND user_id = ? AND deleted_at IS NULL
  `).bind(id, userId).run();
  return result.meta.changes > 0;
}

export async function restoreCourse(id: number, userId: number): Promise<{ success: boolean; error?: string }> {
  const db = getDb();
  const course = await db.prepare('SELECT * FROM courses WHERE id = ? AND user_id = ?')
    .bind(id, userId).first<Course>();

  if (!course) {
    return { success: false, error: 'Course not found' };
  }
  if (!course.deleted_at) {
    return { success: false, error: 'Course is not deleted' };
  }

  const deletedAt = new Date(course.deleted_at).getTime();
  const now = Date.now();
  const twentyFourHours = 24 * 60 * 60 * 1000;

  if (now - deletedAt > twentyFourHours) {
    return { success: false, error: 'Restore window expired (24 hours). Course cannot be recovered.' };
  }

  await db.prepare(`
    UPDATE courses SET deleted_at = NULL, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).bind(id, userId).run();

  return { success: true };
}

/**
 * Get count of courses for a user (for subscription limit checking).
 */
export async function getCourseCount(userId: number): Promise<number> {
  const db = getDb();
  const row = await db.prepare(
    'SELECT COUNT(*) as count FROM courses WHERE user_id = ? AND deleted_at IS NULL',
  ).bind(userId).first<{ count: number }>();
  return row?.count ?? 0;
}
