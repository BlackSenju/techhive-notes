import { getCourseById } from './db-courses';
import { getFilesByCourse } from './db-files';
import { getNotesByCourse } from './db-notes';
import { getFlashcardsByCourse } from './db-flashcards';
import { getDeadlinesByCourse } from './db-deadlines';

/**
 * Generate a self-contained HTML study pack for a course.
 * Print-friendly, inline CSS, no external deps.
 */
export async function generateHtmlStudyPack(courseId: number, userId: number): Promise<string> {
  const course = await getCourseById(courseId, userId);
  if (!course) throw new Error('Course not found');

  const notes = await getNotesByCourse(courseId);
  const flashcards = await getFlashcardsByCourse(courseId);
  const deadlines = await getDeadlinesByCourse(courseId);
  const files = await getFilesByCourse(courseId);

  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(course.name)} — Study Pack</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; max-width: 800px; margin: 0 auto; padding: 40px 24px; }
    h1 { font-size: 24px; margin-bottom: 4px; color: ${course.color}; }
    h2 { font-size: 18px; margin-top: 32px; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid #e5e5e5; }
    h3 { font-size: 14px; margin-top: 16px; margin-bottom: 8px; }
    .meta { font-size: 12px; color: #666; margin-bottom: 24px; }
    .note { margin-bottom: 24px; padding: 16px; background: #f9f9f9; border-radius: 8px; border-left: 4px solid ${course.color}; }
    .note-title { font-size: 14px; font-weight: 600; margin-bottom: 8px; }
    .note-type { display: inline-block; font-size: 11px; padding: 2px 8px; border-radius: 12px; background: #e8e8e8; margin-bottom: 8px; }
    .note-content { font-size: 13px; white-space: pre-wrap; }
    .flashcard { display: inline-block; width: 48%; margin: 1%; padding: 12px; border: 1px solid #ddd; border-radius: 8px; vertical-align: top; min-height: 100px; }
    .flashcard-front { font-weight: 600; font-size: 13px; margin-bottom: 8px; }
    .flashcard-back { font-size: 12px; color: #444; }
    .flashcard-diff { font-size: 10px; color: #888; }
    .deadline { padding: 8px 12px; margin-bottom: 4px; border-radius: 6px; font-size: 13px; display: flex; justify-content: space-between; align-items: center; }
    .deadline-active { background: #fff3cd; }
    .deadline-done { background: #d4edda; text-decoration: line-through; color: #666; }
    .priority { font-size: 11px; padding: 2px 6px; border-radius: 4px; }
    .priority-high { background: #ffe0e0; color: #c00; }
    .priority-medium { background: #e0e8ff; color: #0050c0; }
    .priority-low { background: #e8e8e8; color: #666; }
    .file-list { font-size: 13px; }
    .file-list li { margin-bottom: 4px; }
    .source-tag { font-size: 10px; background: #e8f0ff; color: #1a5ccc; padding: 1px 6px; border-radius: 4px; }
    .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e5e5e5; font-size: 11px; color: #999; text-align: center; }
    @media print {
      body { padding: 0; }
      .note { break-inside: avoid; }
      .flashcard { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <h1>${escapeHtml(course.name)}</h1>
  ${course.description ? `<p style="color:#666;font-size:14px;margin-bottom:4px">${escapeHtml(course.description)}</p>` : ''}
  <p class="meta">Study Pack generated ${dateStr} &middot; TechHive Notes</p>

  ${notes.length > 0 ? `
  <h2>Notes (${notes.length})</h2>
  ${notes.map((n) => `
  <div class="note">
    <span class="note-type">${escapeHtml(n.note_type.replace('_', ' '))}</span>
    <div class="note-title">${escapeHtml(n.title)}</div>
    <div class="note-content">${escapeHtml(n.content)}</div>
  </div>`).join('')}` : ''}

  ${flashcards.length > 0 ? `
  <h2>Flashcards (${flashcards.length})</h2>
  <div>
  ${flashcards.map((fc) => `
  <div class="flashcard">
    <div class="flashcard-front">${escapeHtml(fc.front)}</div>
    <div class="flashcard-back">${escapeHtml(fc.back)}</div>
    <div class="flashcard-diff">${fc.difficulty}</div>
  </div>`).join('')}
  </div>` : ''}

  ${deadlines.length > 0 ? `
  <h2>Deadlines (${deadlines.length})</h2>
  ${deadlines.map((d) => `
  <div class="deadline ${d.completed ? 'deadline-done' : 'deadline-active'}">
    <span>${escapeHtml(d.title)} &mdash; ${d.due_date}</span>
    <span class="priority priority-${d.priority}">${d.priority}</span>
  </div>`).join('')}` : ''}

  ${files.length > 0 ? `
  <h2>Source Files (${files.length})</h2>
  <ul class="file-list">
  ${files.map((f) => `<li>${escapeHtml(f.original_name)} (${formatBytes(f.size_bytes)})</li>`).join('')}
  </ul>` : ''}

  <div class="footer">
    TechHive Notes Study Pack &middot; ${escapeHtml(course.name)} &middot; ${dateStr}
  </div>
</body>
</html>`;
}

/**
 * Generate Anki-compatible CSV for flashcards.
 * UTF-8 with BOM for Excel compatibility.
 */
export async function generateFlashcardsCsv(courseId: number, _userId?: number): Promise<string> {
  const flashcards = await getFlashcardsByCourse(courseId);

  const BOM = '\uFEFF';
  const header = 'Front,Back,Difficulty,Times Correct,Times Wrong';
  const rows = flashcards.map((fc) =>
    [
      csvEscape(fc.front),
      csvEscape(fc.back),
      fc.difficulty,
      fc.times_correct,
      fc.times_wrong,
    ].join(',')
  );

  return BOM + header + '\n' + rows.join('\n');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function csvEscape(str: string): string {
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
