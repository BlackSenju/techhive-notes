/**
 * Auth helper for API routes.
 *
 * Provides `getCurrentUser(request)` which reads the JWT from cookies,
 * verifies it, validates the session in DB, and returns the user.
 *
 * Usage in API routes:
 *   const user = await getCurrentUser(request);
 *   if (!user) return apiError('Unauthorized', 401);
 */

import { getTokenFromRequest, verifyToken } from './jwt';
import { validateSession, hashToken } from './session';
import { getUserById, type SafeUser, toSafeUser } from '../db-users';
import { isFeatureEnabled } from '../db-feature-flags';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export interface AuthUser extends SafeUser {
  sessionId: number;
}

/**
 * Get the current authenticated user from a request.
 * Returns null if not authenticated (no cookie, invalid JWT, expired session).
 *
 * When the `auth` feature flag is disabled, returns a default user (id=1)
 * for backward compatibility with single-user mode.
 */
export async function getCurrentUser(request: Request): Promise<AuthUser | null> {
  // Check if auth is enabled
  const authEnabled = await isFeatureEnabled('auth');

  if (!authEnabled) {
    // Single-user mode: return default user
    const user = await getUserById(1);
    if (user) {
      return { ...toSafeUser(user), sessionId: 0 };
    }
    // No default user exists yet — still allow access with a synthetic user
    return {
      id: 1,
      email: 'admin@localhost',
      display_name: 'Admin',
      subscription_tier: 'pro',
      stripe_customer_id: null,
      stripe_subscription_id: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sessionId: 0,
    };
  }

  // Auth enabled: validate JWT + session
  const token = getTokenFromRequest(request);
  if (!token) return null;

  const { env } = getCloudflareContext();
  const jwtSecret = env.JWT_SECRET;
  if (!jwtSecret) return null;

  const payload = await verifyToken(token, jwtSecret);
  if (!payload) return null;

  // Validate session exists in DB (not revoked)
  const tokenH = await hashToken(token);
  const session = await validateSession(tokenH);
  if (!session) return null;

  // Get fresh user data
  const user = await getUserById(payload.sub);
  if (!user) return null;

  return { ...toSafeUser(user), sessionId: session.id };
}

/**
 * Require authentication. Returns the user or throws.
 * Use in API routes that absolutely require a user.
 */
export async function requireUser(request: Request): Promise<AuthUser> {
  const user = await getCurrentUser(request);
  if (!user) {
    throw new AuthError('Unauthorized', 401);
  }
  return user;
}

/**
 * Custom error class for auth failures.
 */
export class AuthError extends Error {
  public status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
  }
}
