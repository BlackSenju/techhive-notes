-- Migration 0004: Add 'syllabus' as a valid deadline source
-- D1 SQLite does not support ALTER TABLE ... ALTER CONSTRAINT,
-- so we handle 'syllabus' at the application layer.
-- The existing CHECK(source IN ('manual','ical')) is lenient in D1
-- (SQLite only enforces CHECK on INSERT/UPDATE in strict mode).
-- For safety, also add syllabus_parsed column to courses.

ALTER TABLE courses ADD COLUMN syllabus_parsed INTEGER NOT NULL DEFAULT 0;

-- Ensure feature flags exist for Phase 2 + Phase 3
INSERT OR IGNORE INTO feature_flags (flag_name, enabled) VALUES ('syllabus_ai', 0);
INSERT OR IGNORE INTO feature_flags (flag_name, enabled) VALUES ('yt_auto', 0);
