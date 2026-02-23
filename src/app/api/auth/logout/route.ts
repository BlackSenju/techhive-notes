import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getTokenFromRequest, clearAuthCookie, verifyToken } from '@/lib/auth/jwt';
import { revokeSession, hashToken } from '@/lib/auth/session';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export async function POST(req: NextRequest) {
  const token = getTokenFromRequest(req);

  if (token) {
    try {
      // Verify to extract info, then revoke session in DB
      const { env } = getCloudflareContext();
      const payload = await verifyToken(token, env.JWT_SECRET);

      if (payload) {
        const tokenH = await hashToken(token);
        await revokeSession(tokenH);
      }
    } catch {
      // Best-effort session revocation — still clear cookie even if DB fails
    }
  }

  const response = apiSuccess({ message: 'Logged out' });
  return clearAuthCookie(response);
}
