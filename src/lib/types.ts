// ── Database row types ──

import type {
  EventType, PriorityLevel, NoteType, QuizType,
  ResourceType, DifficultyLevel,
} from './constants';

// ─── Courses ───
export interface Course {
  id: number;
  workspace_id: number;
  user_id: number;
  name: string;
  description: string;
  color: string;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CourseWithCounts extends Course {
  file_count: number;
  resource_count: number;
  note_count: number;
  flashcard_count: number;
  quiz_count: number;
  deadline_count: number;
  upcoming_deadlines: number;
}

export interface CreateCourseInput {
  name: string;
  description?: string;
  color?: string;
}

export interface UpdateCourseInput {
  name?: string;
  description?: string;
  color?: string;
}

// ─── Topics ───
export interface Topic {
  id: number;
  course_id: number;
  name: string;
  week_number: number | null;
  date_range_start: string | null;
  date_range_end: string | null;
  created_at: string;
}

// ─── Files ───
export interface StudyFile {
  id: number;
  course_id: number;
  original_name: string;
  stored_name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
  extracted_text: string;
  extraction_status: 'pending' | 'extracting' | 'done' | 'failed';
  topic_id: number | null;
  uploaded_at: string;
}

// ─── Resources ───
export interface Resource {
  id: number;
  course_id: number;
  type: ResourceType;
  url: string;
  title: string;
  content_text: string;
  transcript_text: string;
  status: 'not_fetched' | 'fetching' | 'ready' | 'failed';
  topic_id: number | null;
  created_at: string;
}

// ─── Citations ───
export interface Citation {
  snippet: string;
  source_type: 'file' | 'resource';
  source_id: number;
  source_name: string;
  section_heading?: string;
  paragraph_index?: number;
}

// ─── Notes ───
export interface StudyNote {
  id: number;
  course_id: number;
  source_type: 'file' | 'resource' | 'course';
  source_id: number | null;
  title: string;
  content: string;
  note_type: NoteType;
  citations_json: string;
  generated_by: 'ai' | 'manual';
  created_at: string;
}

// ─── Flashcards ───
export interface Flashcard {
  id: number;
  course_id: number;
  source_type: 'file' | 'resource' | 'course';
  source_id: number | null;
  front: string;
  back: string;
  citations_json: string;
  difficulty: DifficultyLevel;
  times_correct: number;
  times_wrong: number;
  last_reviewed: string | null;
  created_at: string;
}

// ─── Quizzes ───
export interface Quiz {
  id: number;
  course_id: number;
  title: string;
  quiz_type: QuizType;
  questions_json: string;
  citations_json: string;
  created_at: string;
}

export interface QuizQuestion {
  question: string;
  options?: string[];       // for multiple_choice
  correct_answer: string;
  explanation: string;
  sources: number[];
}

export interface QuizAttempt {
  id: number;
  quiz_id: number;
  score: number;
  total_questions: number;
  answers_json: string;
  created_at: string;
}

// ─── Mistakes ───
export interface Mistake {
  id: number;
  course_id: number;
  question: string;
  correct_answer: string;
  user_answer: string;
  why_missed: string;
  rule_lesson: string;
  source_type: 'quiz' | 'flashcard' | null;
  source_id: number | null;
  reviewed_count: number;
  next_review: string | null;
  created_at: string;
}

// ─── Deadlines ───
export interface Deadline {
  id: number;
  course_id: number;
  title: string;
  due_date: string;
  type: EventType;
  priority: PriorityLevel;
  completed: number;
  source: 'manual' | 'ical' | 'syllabus';
  created_at: string;
}

// ─── AI State ───
export interface AiState {
  id: number;
  daily_count: number;
  daily_cap: number;
  last_reset_date: string;
}

// ─── Feature Flags ───
export interface FeatureFlag {
  id: number;
  flag_name: string;
  enabled: number;
  created_at: string;
}

// ─── API Types ───
export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: string | null;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}
