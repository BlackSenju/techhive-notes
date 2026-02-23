import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { verifyPassword } from '@/lib/auth/crypto';
import { createToken, setAuthCookie, getJwtExpirySeconds } from '@/lib/auth/jwt';
import { createSession, hashToken } from '@/lib/auth/session';
import { getUserByEmail, toSafeUser } from '@/lib/db-users';
import { validateEmail, validatePassword } from '@/lib/auth/validation';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/constants';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export async function POST(req: NextRequest) {
  try {
    // Rate limit (brute-force protection)
    const rateCheck = checkRateLimit('auth_login', RATE_LIMITS.auth_login);
    if (!rateCheck.allowed) {
      return apiError(`Too many login attempts. Try again in ${Math.ceil(rateCheck.resetMs / 60000)} minutes`, 429);
    }

    let body: { email?: string; password?: string };
    try {
      body = await req.json();
    } catch {
      return apiError('Invalid request body', 400);
    }

    const { email, password } = body;

    // Validate inputs (basic check — detailed errors for security)
    const emailCheck = validateEmail(email ?? '');
    if (!emailCheck.valid) return apiError('Invalid email or password', 401);

    const passwordCheck = validatePassword(password ?? '');
    if (!passwordCheck.valid) return apiError('Invalid email or password', 401);

    // Look up user
    const user = await getUserByEmail(email!);
    if (!user) {
      // Don't reveal whether email exists
      return apiError('Invalid email or password', 401);
    }

    // Verify password with pepper
    const { env } = getCloudflareContext();
    const pepper = env.JWT_SECRET;
    const valid = await verifyPassword(password!, user.password_hash, pepper);
    if (!valid) {
      return apiError('Invalid email or password', 401);
    }

    // Create JWT + session (revokes previous sessions — session rotation)
    const token = await createToken(
      { sub: user.id, email: user.email, tier: user.subscription_tier, sessionId: 0 },
      pepper,
    );

    const tokenH = await hashToken(token);
    const expiresAt = new Date(Date.now() + getJwtExpirySeconds() * 1000);
    const session = await createSession(user.id, tokenH, expiresAt);

    // Re-create token with real sessionId
    const finalToken = await createToken(
      { sub: user.id, email: user.email, tier: user.subscription_tier, sessionId: session.id },
      pepper,
    );

    // Update session with the final token hash
    // (since we re-created the token, we need to update the hash)
    const finalTokenH = await hashToken(finalToken);
    const db = (await import('@/lib/db')).getDb();
    await db.prepare('UPDATE sessions SET token_hash = ? WHERE id = ?')
      .bind(finalTokenH, session.id).run();

    // Set cookie and return user
    const response = apiSuccess(toSafeUser(user));
    return setAuthCookie(response, finalToken);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[login] Unhandled error:', message, error);
    return apiError(`Login failed: ${message}`, 500);
  }
}
