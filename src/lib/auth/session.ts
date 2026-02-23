/**
 * Session management for server-side token revocation.
 *
 * Each login creates a session row in the DB with a hashed token.
 * Previous sessions for the same user are revoked (rotated).
 * Middleware validates sessions exist and aren't expired.
 */

import { getDb } from '../db';

export interface Session {
  id: number;
  user_id: number;
  token_hash: string;
  expires_at: string;
  created_at: string;
}

/**
 * Create a new session and revoke all previous sessions for the user.
 * This implements session rotation on login.
 */
export async function createSession(
  userId: number,
  tokenHash: string,
  expiresAt: Date,
): Promise<Session> {
  const db = getDb();

  // Revoke all existing sessions for this user (session rotation)
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run();

  // Create new session
  const result = await db.prepare(`
    INSERT INTO sessions (user_id, token_hash, expires_at)
    VALUES (?, ?, ?)
  `).bind(userId, tokenHash, expiresAt.toISOString()).run();

  const session = await db.prepare('SELECT * FROM sessions WHERE id = ?')
    .bind(result.meta.last_row_id).first<Session>();

  return session!;
}

/**
 * Validate a session exists and hasn't expired.
 * Returns the session if valid, null otherwise.
 */
export async function validateSession(tokenHash: string): Promise<Session | null> {
  const db = getDb();

  const session = await db.prepare(`
    SELECT * FROM sessions
    WHERE token_hash = ? AND expires_at > datetime('now')
  `).bind(tokenHash).first<Session>();

  return session ?? null;
}

/**
 * Revoke a specific session by its token hash.
 */
export async function revokeSession(tokenHash: string): Promise<boolean> {
  const db = getDb();
  const result = await db.prepare('DELETE FROM sessions WHERE token_hash = ?')
    .bind(tokenHash).run();
  return result.meta.changes > 0;
}

/**
 * Revoke all sessions for a user (e.g., on password change).
 */
export async function revokeAllUserSessions(userId: number): Promise<number> {
  const db = getDb();
  const result = await db.prepare('DELETE FROM sessions WHERE user_id = ?')
    .bind(userId).run();
  return result.meta.changes;
}

/**
 * Clean up expired sessions (maintenance).
 */
export async function cleanExpiredSessions(): Promise<number> {
  const db = getDb();
  const result = await db.prepare(
    "DELETE FROM sessions WHERE expires_at <= datetime('now')",
  ).run();
  return result.meta.changes;
}

/**
 * Hash a token for storage (using SHA-256).
 * We store hashes, not raw tokens, so DB compromise doesn't expose sessions.
 */
export async function hashToken(token: string): Promise<string> {
  const encoded = new TextEncoder().encode(token);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  const hashArray = new Uint8Array(hashBuffer);
  return Array.from(hashArray).map((b) => b.toString(16).padStart(2, '0')).join('');
}
