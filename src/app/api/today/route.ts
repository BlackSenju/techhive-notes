import { apiSuccess } from '@/lib/api-response';
import { getTodayActions, getStudyStats } from '@/lib/today-engine';

export async function GET() {
  const actions = await getTodayActions();
  const stats = await getStudyStats();
  return apiSuccess({ actions, stats });
}
