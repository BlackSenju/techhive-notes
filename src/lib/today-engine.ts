import { getOverdueDeadlines, getUpcomingDeadlines } from './db-deadlines';
import { getMistakesDueForReview } from './db-mistakes';
import { getDb } from './db';

export interface TodayAction {
  type: 'overdue' | 'deadline_soon' | 'unprocessed_file' | 'mistake_review' | 'low_coverage';
  priority: number;
  title: string;
  description: string;
  courseId?: number;
  courseName?: string;
  actionUrl?: string;
}

/**
 * Generates a prioritized list of study actions for today.
 * Rule-based engine (no AI required).
 * Scoped to a specific user's courses.
 */
export async function getTodayActions(userId: number): Promise<TodayAction[]> {
  const actions: TodayAction[] = [];

  // 1. Overdue deadlines (highest priority)
  const overdue = await getOverdueDeadlines(userId);
  for (const d of overdue) {
    const courseName = await getCourseNameById(d.course_id);
    actions.push({
      type: 'overdue',
      priority: 1,
      title: `OVERDUE: ${d.title}`,
      description: `Was due ${d.due_date} for ${courseName}`,
      courseId: d.course_id,
      courseName,
    });
  }

  // 2. Deadlines in the next 48 hours
  const soon = await getUpcomingDeadlines(2, userId);
  for (const d of soon) {
    const courseName = await getCourseNameById(d.course_id);
    actions.push({
      type: 'deadline_soon',
      priority: 2,
      title: `Due soon: ${d.title}`,
      description: `Due ${d.due_date} for ${courseName}`,
      courseId: d.course_id,
      courseName,
    });
  }

  // 3. Files with extracted text but no notes generated
  const db = getDb();
  const { results: unprocessed } = await db.prepare(`
    SELECT f.id, f.original_name, f.course_id, c.name as course_name
    FROM files f
    JOIN courses c ON c.id = f.course_id
    WHERE f.extraction_status = 'done'
      AND f.extracted_text != ''
      AND c.deleted_at IS NULL
      AND c.user_id = ?
      AND NOT EXISTS (
        SELECT 1 FROM notes n
        WHERE n.source_type = 'file' AND n.source_id = f.id
      )
    ORDER BY f.uploaded_at DESC
    LIMIT 5
  `).bind(userId).all<{ id: number; original_name: string; course_id: number; course_name: string }>();

  for (const f of unprocessed) {
    actions.push({
      type: 'unprocessed_file',
      priority: 3,
      title: `Generate notes: ${f.original_name}`,
      description: `File uploaded to ${f.course_name} but no notes created yet`,
      courseId: f.course_id,
      courseName: f.course_name,
    });
  }

  // 4. Mistakes due for review
  const mistakes = await getMistakesDueForReview(userId);
  if (mistakes.length > 0) {
    actions.push({
      type: 'mistake_review',
      priority: 4,
      title: `Review ${mistakes.length} mistake${mistakes.length > 1 ? 's' : ''}`,
      description: 'Spaced repetition: these mistakes are ready for review',
    });
  }

  // 5. Low-coverage courses (files but <50% have notes)
  const { results: lowCoverage } = await db.prepare(`
    SELECT c.id, c.name,
      COUNT(DISTINCT f.id) as file_count,
      COUNT(DISTINCT n.id) as note_count
    FROM courses c
    LEFT JOIN files f ON f.course_id = c.id AND f.extraction_status = 'done'
    LEFT JOIN notes n ON n.course_id = c.id
    WHERE c.deleted_at IS NULL AND c.user_id = ?
    GROUP BY c.id
    HAVING file_count > 0 AND (CAST(note_count AS REAL) / CAST(file_count AS REAL)) < 0.5
    LIMIT 3
  `).bind(userId).all<{ id: number; name: string; file_count: number; note_count: number }>();

  for (const c of lowCoverage) {
    actions.push({
      type: 'low_coverage',
      priority: 5,
      title: `Low coverage: ${c.name}`,
      description: `${c.note_count} notes for ${c.file_count} files — generate more notes`,
      courseId: c.id,
      courseName: c.name,
    });
  }

  return actions.sort((a, b) => a.priority - b.priority);
}

async function getCourseNameById(courseId: number): Promise<string> {
  const db = getDb();
  const row = await db.prepare('SELECT name FROM courses WHERE id = ?').bind(courseId).first<{ name: string }>();
  return row?.name ?? 'Unknown Course';
}

/**
 * Get study stats across all of a user's courses.
 */
export async function getStudyStats(userId: number): Promise<{
  totalCourses: number;
  totalFiles: number;
  totalNotes: number;
  totalFlashcards: number;
  totalQuizzes: number;
  totalMistakes: number;
  mistakesDue: number;
  upcomingDeadlines: number;
  overdueDeadlines: number;
}> {
  const db = getDb();

  const row = await db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM courses WHERE deleted_at IS NULL AND user_id = ?) as totalCourses,
      (SELECT COUNT(*) FROM files f JOIN courses c ON c.id = f.course_id WHERE c.user_id = ? AND c.deleted_at IS NULL) as totalFiles,
      (SELECT COUNT(*) FROM notes n JOIN courses c ON c.id = n.course_id WHERE c.user_id = ? AND c.deleted_at IS NULL) as totalNotes,
      (SELECT COUNT(*) FROM flashcards fc JOIN courses c ON c.id = fc.course_id WHERE c.user_id = ? AND c.deleted_at IS NULL) as totalFlashcards,
      (SELECT COUNT(*) FROM quizzes q JOIN courses c ON c.id = q.course_id WHERE c.user_id = ? AND c.deleted_at IS NULL) as totalQuizzes,
      (SELECT COUNT(*) FROM mistakes m JOIN courses c ON c.id = m.course_id WHERE c.user_id = ? AND c.deleted_at IS NULL) as totalMistakes
  `).bind(userId, userId, userId, userId, userId, userId).first<{
    totalCourses: number;
    totalFiles: number;
    totalNotes: number;
    totalFlashcards: number;
    totalQuizzes: number;
    totalMistakes: number;
  }>();

  const mistakes = await getMistakesDueForReview(userId);
  const upcoming = await getUpcomingDeadlines(7, userId);
  const overdueList = await getOverdueDeadlines(userId);

  return {
    totalCourses: row?.totalCourses ?? 0,
    totalFiles: row?.totalFiles ?? 0,
    totalNotes: row?.totalNotes ?? 0,
    totalFlashcards: row?.totalFlashcards ?? 0,
    totalQuizzes: row?.totalQuizzes ?? 0,
    totalMistakes: row?.totalMistakes ?? 0,
    mistakesDue: mistakes.length,
    upcomingDeadlines: upcoming.length,
    overdueDeadlines: overdueList.length,
  };
}
