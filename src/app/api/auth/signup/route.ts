import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { hashPassword } from '@/lib/auth/crypto';
import { createToken, setAuthCookie, getJwtExpirySeconds } from '@/lib/auth/jwt';
import { createSession, hashToken } from '@/lib/auth/session';
import { createUser, emailExists, toSafeUser } from '@/lib/db-users';
import { validateEmail, validatePassword, validateDisplayName } from '@/lib/auth/validation';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/constants';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export async function POST(req: NextRequest) {
  try {
    // Rate limit
    const rateCheck = checkRateLimit('auth_signup', RATE_LIMITS.auth_signup);
    if (!rateCheck.allowed) {
      return apiError(`Too many signup attempts. Try again in ${Math.ceil(rateCheck.resetMs / 60000)} minutes`, 429);
    }

    let body: { email?: string; password?: string; displayName?: string };
    try {
      body = await req.json();
    } catch {
      return apiError('Invalid request body', 400);
    }

    const { email, password, displayName } = body;

    // Validate inputs
    const emailCheck = validateEmail(email ?? '');
    if (!emailCheck.valid) return apiError(emailCheck.error!, 400);

    const passwordCheck = validatePassword(password ?? '');
    if (!passwordCheck.valid) return apiError(passwordCheck.error!, 400);

    const nameCheck = validateDisplayName(displayName ?? '');
    if (!nameCheck.valid) return apiError(nameCheck.error!, 400);

    // Check if email already registered
    const exists = await emailExists(email!);
    if (exists) {
      return apiError('An account with this email already exists', 409);
    }

    // Hash password with pepper
    const { env } = getCloudflareContext();
    const pepper = env.JWT_SECRET;
    if (!pepper) {
      return apiError('Server configuration error: JWT_SECRET not set', 500);
    }
    const passwordHash = await hashPassword(password!, pepper);

    // Create user
    const user = await createUser({
      email: email!,
      password_hash: passwordHash,
      display_name: displayName!.trim(),
    });

    // Create JWT + session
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

    // Set cookie and return user
    const response = apiSuccess(toSafeUser(user), 201);
    return setAuthCookie(response, finalToken);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[signup] Unhandled error:', message, error);
    return apiError(`Signup failed: ${message}`, 500);
  }
}
