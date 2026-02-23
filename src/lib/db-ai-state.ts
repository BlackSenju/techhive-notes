import { getDb } from './db';
import type { AiState } from './types';

export async function getAiState(): Promise<AiState> {
  const db = getDb();
  const state = await db.prepare('SELECT * FROM ai_state WHERE id = 1').first<AiState>();
  return state!;
}

export async function checkAndIncrementAi(): Promise<{ allowed: boolean; remaining: number; cap: number }> {
  const db = getDb();
  const state = await db.prepare('SELECT * FROM ai_state WHERE id = 1').first<AiState>();
  if (!state) {
    return { allowed: false, remaining: 0, cap: 50 };
  }

  const today = new Date().toISOString().split('T')[0];

  // Reset if new day
  if (state.last_reset_date !== today) {
    await db.prepare(
      'UPDATE ai_state SET daily_count = 1, last_reset_date = ? WHERE id = 1',
    ).bind(today).run();
    return { allowed: true, remaining: state.daily_cap - 1, cap: state.daily_cap };
  }

  // Check cap
  if (state.daily_count >= state.daily_cap) {
    return { allowed: false, remaining: 0, cap: state.daily_cap };
  }

  // Increment
  await db.prepare('UPDATE ai_state SET daily_count = daily_count + 1 WHERE id = 1').run();
  return {
    allowed: true,
    remaining: state.daily_cap - state.daily_count - 1,
    cap: state.daily_cap,
  };
}
