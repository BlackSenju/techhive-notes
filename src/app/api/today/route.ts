import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getTodayActions, getStudyStats } from '@/lib/today-engine';
import { getCurrentUser } from '@/lib/auth/helpers';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const actions = await getTodayActions(user.id);
  const stats = await getStudyStats(user.id);
  return apiSuccess({ actions, stats });
}
