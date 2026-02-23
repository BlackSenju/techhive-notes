import { getDb } from './db';
import type { StudyNote } from './types';
import type { NoteType } from './constants';

export async function getNotesByCourse(courseId: number): Promise<StudyNote[]> {
  const db = getDb();
  const { results } = await db.prepare(
    'SELECT * FROM notes WHERE course_id = ? ORDER BY created_at DESC',
  ).bind(courseId).all<StudyNote>();
  return results;
}

export async function getNotesBySource(sourceType: string, sourceId: number): Promise<StudyNote[]> {
  const db = getDb();
  const { results } = await db.prepare(
    'SELECT * FROM notes WHERE source_type = ? AND source_id = ? ORDER BY created_at DESC',
  ).bind(sourceType, sourceId).all<StudyNote>();
  return results;
}

export async function createNote(input: {
  courseId: number;
  sourceType: 'file' | 'resource' | 'course';
  sourceId: number | null;
  title: string;
  content: string;
  noteType: NoteType;
  citationsJson?: string;
  generatedBy?: 'ai' | 'manual';
}): Promise<StudyNote> {
  const db = getDb();
  const result = await db.prepare(`
    INSERT INTO notes (course_id, source_type, source_id, title, content, note_type, citations_json, generated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    input.courseId,
    input.sourceType,
    input.sourceId,
    input.title,
    input.content,
    input.noteType,
    input.citationsJson ?? '[]',
    input.generatedBy ?? 'ai',
  ).run();
  const note = await db.prepare('SELECT * FROM notes WHERE id = ?')
    .bind(result.meta.last_row_id).first<StudyNote>();
  return note!;
}

export async function deleteNote(id: number): Promise<boolean> {
  const db = getDb();
  const result = await db.prepare('DELETE FROM notes WHERE id = ?').bind(id).run();
  return result.meta.changes > 0;
}
