import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getCurrentUser } from '@/lib/auth/helpers';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);

  if (!user) {
    return apiError('Not authenticated', 401);
  }

  return apiSuccess({
    id: user.id,
    email: user.email,
    displayName: user.display_name,
    tier: user.subscription_tier,
  });
}
