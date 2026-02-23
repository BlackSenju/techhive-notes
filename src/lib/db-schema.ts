// ── All CREATE TABLE statements for TechHive Notes ──

export const SCHEMA_STATEMENTS: string[] = [
  // Courses
  `CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id INTEGER NOT NULL DEFAULT 1,
    user_id INTEGER NOT NULL DEFAULT 1,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#4f46e5',
    deleted_at TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,

  // Topics
  `CREATE TABLE IF NOT EXISTS topics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    week_number INTEGER,
    date_range_start TEXT,
    date_range_end TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (course_id) REFERENCES courses(id)
  )`,

  // Files
  `CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    storage_path TEXT NOT NULL,
    extracted_text TEXT NOT NULL DEFAULT '',
    extraction_status TEXT NOT NULL DEFAULT 'pending'
      CHECK(extraction_status IN ('pending','extracting','done','failed')),
    topic_id INTEGER,
    uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (topic_id) REFERENCES topics(id)
  )`,

  // Resources
  `CREATE TABLE IF NOT EXISTS resources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('website','youtube')),
    url TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    content_text TEXT NOT NULL DEFAULT '',
    transcript_text TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'not_fetched'
      CHECK(status IN ('not_fetched','fetching','ready','failed')),
    topic_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (topic_id) REFERENCES topics(id)
  )`,

  // Notes
  `CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    source_type TEXT NOT NULL CHECK(source_type IN ('file','resource','course')),
    source_id INTEGER,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    note_type TEXT NOT NULL CHECK(note_type IN ('summary','cheat_sheet','key_terms','comprehension')),
    citations_json TEXT NOT NULL DEFAULT '[]',
    generated_by TEXT NOT NULL DEFAULT 'ai',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (course_id) REFERENCES courses(id)
  )`,

  // Flashcards
  `CREATE TABLE IF NOT EXISTS flashcards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    source_type TEXT NOT NULL CHECK(source_type IN ('file','resource','course')),
    source_id INTEGER,
    front TEXT NOT NULL,
    back TEXT NOT NULL,
    citations_json TEXT NOT NULL DEFAULT '[]',
    difficulty TEXT NOT NULL DEFAULT 'medium'
      CHECK(difficulty IN ('easy','medium','hard')),
    times_correct INTEGER NOT NULL DEFAULT 0,
    times_wrong INTEGER NOT NULL DEFAULT 0,
    last_reviewed TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (course_id) REFERENCES courses(id)
  )`,

  // Quizzes
  `CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    quiz_type TEXT NOT NULL
      CHECK(quiz_type IN ('multiple_choice','short_answer','essay','problem_set')),
    questions_json TEXT NOT NULL DEFAULT '[]',
    citations_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (course_id) REFERENCES courses(id)
  )`,

  // Quiz attempts
  `CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL,
    score REAL,
    total_questions INTEGER,
    answers_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id)
  )`,

  // Mistakes
  `CREATE TABLE IF NOT EXISTS mistakes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    question TEXT NOT NULL,
    correct_answer TEXT NOT NULL,
    user_answer TEXT NOT NULL DEFAULT '',
    why_missed TEXT NOT NULL DEFAULT '',
    rule_lesson TEXT NOT NULL DEFAULT '',
    source_type TEXT CHECK(source_type IN ('quiz','flashcard')),
    source_id INTEGER,
    reviewed_count INTEGER NOT NULL DEFAULT 0,
    next_review TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (course_id) REFERENCES courses(id)
  )`,

  // Deadlines
  `CREATE TABLE IF NOT EXISTS deadlines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    due_date TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'assignment'
      CHECK(type IN ('assignment','exam','lab','final','project','reading','other')),
    priority TEXT NOT NULL DEFAULT 'medium'
      CHECK(priority IN ('low','medium','high','critical')),
    completed INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'manual'
      CHECK(source IN ('manual','ical','syllabus')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (course_id) REFERENCES courses(id)
  )`,

  // AI state (singleton)
  `CREATE TABLE IF NOT EXISTS ai_state (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    daily_count INTEGER NOT NULL DEFAULT 0,
    daily_cap INTEGER NOT NULL DEFAULT 50,
    last_reset_date TEXT NOT NULL DEFAULT (date('now'))
  )`,

  // Feature flags
  `CREATE TABLE IF NOT EXISTS feature_flags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    flag_name TEXT UNIQUE NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,

  // ── Indexes ──
  'CREATE INDEX IF NOT EXISTS idx_files_course ON files(course_id)',
  'CREATE INDEX IF NOT EXISTS idx_resources_course ON resources(course_id)',
  'CREATE INDEX IF NOT EXISTS idx_notes_course ON notes(course_id)',
  'CREATE INDEX IF NOT EXISTS idx_notes_source ON notes(source_type, source_id)',
  'CREATE INDEX IF NOT EXISTS idx_flashcards_course ON flashcards(course_id)',
  'CREATE INDEX IF NOT EXISTS idx_quizzes_course ON quizzes(course_id)',
  'CREATE INDEX IF NOT EXISTS idx_deadlines_course ON deadlines(course_id)',
  'CREATE INDEX IF NOT EXISTS idx_deadlines_due ON deadlines(due_date)',
  'CREATE INDEX IF NOT EXISTS idx_mistakes_course ON mistakes(course_id)',
  'CREATE INDEX IF NOT EXISTS idx_topics_course ON topics(course_id)',
];
