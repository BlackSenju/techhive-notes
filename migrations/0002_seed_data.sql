-- TechHive Notes: Seed Data

-- AI state singleton
INSERT OR IGNORE INTO ai_state (id, daily_count, daily_cap, last_reset_date)
VALUES (1, 0, 50, date('now'));

-- Default feature flags (all disabled)
INSERT OR IGNORE INTO feature_flags (flag_name, enabled) VALUES ('networking_pack', 0);
INSERT OR IGNORE INTO feature_flags (flag_name, enabled) VALUES ('youtube_auto_fetch', 0);
INSERT OR IGNORE INTO feature_flags (flag_name, enabled) VALUES ('docx_support', 0);
INSERT OR IGNORE INTO feature_flags (flag_name, enabled) VALUES ('pptx_support', 0);
