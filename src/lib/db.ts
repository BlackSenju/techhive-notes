// ── D1 Database binding for Cloudflare Workers ──
import { getCloudflareContext } from '@opennextjs/cloudflare';

export function getDb(): D1Database {
  const { env } = getCloudflareContext();
  return env.DB;
}

/**
 * Verify that a course belongs to the given user.
 * Returns the course_id if valid, null if not found or not owned.
 * Used by all sub-resource db functions (files, notes, flashcards, etc.)
 * to enforce data isolation without changing every query.
 */
export async function verifyCourseOwnership(
  courseId: number,
  userId: number,
): Promise<boolean> {
  const db = getDb();
  const row = await db.prepare(
    'SELECT 1 FROM courses WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
  ).bind(courseId, userId).first<{ 1: number }>();
  return row !== null;
}

/**
 * Get the user_id for a course (for sub-resource operations where
 * we need to verify ownership via the parent course).
 */
export async function getCourseUserId(courseId: number): Promise<number | null> {
  const db = getDb();
  const row = await db.prepare(
    'SELECT user_id FROM courses WHERE id = ? AND deleted_at IS NULL',
  ).bind(courseId).first<{ user_id: number }>();
  return row?.user_id ?? null;
}
