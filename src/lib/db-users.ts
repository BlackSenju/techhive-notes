/**
 * User data access layer.
 *
 * Manages user CRUD operations for authentication.
 * Uses immutable patterns — all functions return new objects.
 */

import { getDb } from './db';

export interface User {
  id: number;
  email: string;
  password_hash: string;
  display_name: string;
  subscription_tier: 'free' | 'pro' | 'team';
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  created_at: string;
  updated_at: string;
}

/** User without password hash — safe to return to client */
export type SafeUser = Omit<User, 'password_hash'>;

export interface CreateUserInput {
  email: string;
  password_hash: string;
  display_name: string;
}

export interface UpdateUserInput {
  display_name?: string;
  subscription_tier?: 'free' | 'pro' | 'team';
  stripe_customer_id?: string;
  stripe_subscription_id?: string;
}

/**
 * Create a new user. Returns the full user (with hash) for internal use.
 * Throws on duplicate email (UNIQUE constraint).
 */
export async function createUser(input: CreateUserInput): Promise<User> {
  const db = getDb();
  const result = await db.prepare(`
    INSERT INTO users (email, password_hash, display_name)
    VALUES (?, ?, ?)
  `).bind(
    input.email.toLowerCase().trim(),
    input.password_hash,
    input.display_name.trim(),
  ).run();

  const user = await db.prepare('SELECT * FROM users WHERE id = ?')
    .bind(result.meta.last_row_id).first<User>();
  return user!;
}

/**
 * Get a user by email (for login). Returns full user including hash.
 */
export async function getUserByEmail(email: string): Promise<User | null> {
  const db = getDb();
  return db.prepare('SELECT * FROM users WHERE email = ?')
    .bind(email.toLowerCase().trim()).first<User>();
}

/**
 * Get a user by ID. Returns full user including hash.
 */
export async function getUserById(id: number): Promise<User | null> {
  const db = getDb();
  return db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<User>();
}

/**
 * Update user fields. Returns the updated user.
 */
export async function updateUser(id: number, input: UpdateUserInput): Promise<User | null> {
  const db = getDb();
  const existing = await getUserById(id);
  if (!existing) return null;

  const updated = {
    display_name: input.display_name ?? existing.display_name,
    subscription_tier: input.subscription_tier ?? existing.subscription_tier,
    stripe_customer_id: input.stripe_customer_id ?? existing.stripe_customer_id,
    stripe_subscription_id: input.stripe_subscription_id ?? existing.stripe_subscription_id,
  };

  await db.prepare(`
    UPDATE users
    SET display_name = ?,
        subscription_tier = ?,
        stripe_customer_id = ?,
        stripe_subscription_id = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).bind(
    updated.display_name,
    updated.subscription_tier,
    updated.stripe_customer_id,
    updated.stripe_subscription_id,
    id,
  ).run();

  return db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<User>();
}

/**
 * Check if an email is already registered.
 */
export async function emailExists(email: string): Promise<boolean> {
  const db = getDb();
  const row = await db.prepare('SELECT 1 FROM users WHERE email = ?')
    .bind(email.toLowerCase().trim()).first<{ 1: number }>();
  return row !== null;
}

/**
 * Strip password hash from a user object for client-safe responses.
 */
export function toSafeUser(user: User): SafeUser {
  const { password_hash: _, ...safe } = user;
  return safe;
}

/**
 * Get total user count (for admin/metrics).
 */
export async function getUserCount(): Promise<number> {
  const db = getDb();
  const row = await db.prepare('SELECT COUNT(*) as count FROM users').first<{ count: number }>();
  return row?.count ?? 0;
}
