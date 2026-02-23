// ── App-wide constants ──

export const APP_NAME = 'TechHive Notes';
export const APP_TAGLINE = 'Study smarter. Learn faster.';

// Upload guardrails
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_MIME_TYPES = new Set([
  'text/plain',
  'text/markdown',
  'text/x-markdown',
  'application/pdf',
]);
export const ALLOWED_EXTENSIONS = new Set(['.txt', '.md', '.pdf']);

// Rate limits
export const RATE_LIMITS = {
  upload: { maxRequests: 10, windowMs: 60 * 60 * 1000 },           // 10/hr
  summarize: { maxRequests: 5, windowMs: 60 * 60 * 1000 },         // 5/hr
  generate: { maxRequests: 10, windowMs: 60 * 60 * 1000 },         // 10/hr
  import: { maxRequests: 5, windowMs: 60 * 60 * 1000 },            // 5/hr
  fetch: { maxRequests: 10, windowMs: 60 * 60 * 1000 },            // 10/hr
  ask: { maxRequests: 10, windowMs: 60 * 60 * 1000 },              // 10/hr
  // Auth rate limits (brute-force protection)
  auth_login: { maxRequests: 10, windowMs: 15 * 60 * 1000 },       // 10/15min
  auth_signup: { maxRequests: 5, windowMs: 60 * 60 * 1000 },       // 5/hr
  // V2 feature rate limits
  syllabus_parse: { maxRequests: 3, windowMs: 60 * 60 * 1000 },    // 3/hr
  playlist_import: { maxRequests: 3, windowMs: 60 * 60 * 1000 },   // 3/hr
  transcript_fetch: { maxRequests: 20, windowMs: 60 * 60 * 1000 }, // 20/hr
} as const;

// AI defaults
export const DEFAULT_AI_DAILY_CAP = 50;
export const AI_MODEL = 'gpt-4o-mini';
export const AI_MAX_TOKENS = 4000;
export const AI_TEMPERATURE = 0.3;
export const MAX_SOURCE_CHARS = 12_000;

// Course colors
export const COURSE_COLORS = [
  { name: 'Indigo', value: '#4f46e5' },
  { name: 'Red', value: '#dc2626' },
  { name: 'Amber', value: '#d97706' },
  { name: 'Emerald', value: '#059669' },
  { name: 'Blue', value: '#2563eb' },
  { name: 'Violet', value: '#7c3aed' },
  { name: 'Rose', value: '#e11d48' },
  { name: 'Teal', value: '#0d9488' },
] as const;

// Event / deadline types
export const EVENT_TYPES = ['assignment', 'exam', 'lab', 'final', 'project', 'reading', 'other'] as const;
export const PRIORITY_LEVELS = ['low', 'medium', 'high', 'critical'] as const;
export const NOTE_TYPES = ['summary', 'cheat_sheet', 'key_terms', 'comprehension'] as const;
export const QUIZ_TYPES = ['multiple_choice', 'short_answer', 'essay', 'problem_set'] as const;
export const RESOURCE_TYPES = ['website', 'youtube'] as const;
export const DIFFICULTY_LEVELS = ['easy', 'medium', 'hard'] as const;

export type EventType = (typeof EVENT_TYPES)[number];
export type PriorityLevel = (typeof PRIORITY_LEVELS)[number];
export type NoteType = (typeof NOTE_TYPES)[number];
export type QuizType = (typeof QUIZ_TYPES)[number];
export type ResourceType = (typeof RESOURCE_TYPES)[number];
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];
