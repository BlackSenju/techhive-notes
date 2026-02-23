/**
 * Feature flags data access layer.
 *
 * Uses the existing `feature_flags` table to gate features.
 * All V2 features ship behind flags for progressive rollout.
 *
 * Flags:
 * - auth: Enable multi-user authentication
 * - syllabus_ai: Enable AI syllabus parsing
 * - yt_auto: Enable YouTube auto-transcript/playlist import
 * - billing: Enable Stripe subscriptions and feature gating
 * - networking_pack: Enable CCNA/Net+ optional pack
 * - youtube_auto_fetch: Legacy flag (replaced by yt_auto)
 * - docx_support: Enable DOCX file uploads
 * - pptx_support: Enable PPTX file uploads
 */

import { getDb } from './db';

interface FeatureFlag {
  id: number;
  flag_name: string;
  enabled: number;
  created_at: string;
}

/**
 * Check if a feature flag is enabled.
 * Returns false for unknown flags (safe default).
 */
export async function isFeatureEnabled(flagName: string): Promise<boolean> {
  const db = getDb();
  const row = await db.prepare(
    'SELECT enabled FROM feature_flags WHERE flag_name = ?',
  ).bind(flagName).first<{ enabled: number }>();

  return row?.enabled === 1;
}

/**
 * Get all feature flags.
 */
export async function getAllFeatureFlags(): Promise<Record<string, boolean>> {
  const db = getDb();
  const { results } = await db.prepare(
    'SELECT flag_name, enabled FROM feature_flags ORDER BY flag_name',
  ).all<FeatureFlag>();

  const flags: Record<string, boolean> = {};
  for (const row of results) {
    flags[row.flag_name] = row.enabled === 1;
  }
  return flags;
}

/**
 * Set a feature flag's enabled state.
 */
export async function setFeatureFlag(flagName: string, enabled: boolean): Promise<void> {
  const db = getDb();
  await db.prepare(`
    INSERT INTO feature_flags (flag_name, enabled)
    VALUES (?, ?)
    ON CONFLICT(flag_name) DO UPDATE SET enabled = excluded.enabled
  `).bind(flagName, enabled ? 1 : 0).run();
}

/**
 * Create a feature flag if it doesn't exist (idempotent).
 */
export async function ensureFeatureFlag(flagName: string, defaultEnabled: boolean = false): Promise<void> {
  const db = getDb();
  await db.prepare(`
    INSERT OR IGNORE INTO feature_flags (flag_name, enabled)
    VALUES (?, ?)
  `).bind(flagName, defaultEnabled ? 1 : 0).run();
}
