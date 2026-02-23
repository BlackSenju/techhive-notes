import { getDb } from './db';
import { deleteUploadedFile } from './upload';
import type { StudyFile } from './types';

export async function getFilesByCourse(courseId: number): Promise<StudyFile[]> {
  const db = getDb();
  const { results } = await db.prepare(
    'SELECT * FROM files WHERE course_id = ? ORDER BY uploaded_at DESC',
  ).bind(courseId).all<StudyFile>();
  return results;
}

export async function getFileById(id: number): Promise<StudyFile | null> {
  const db = getDb();
  return db.prepare('SELECT * FROM files WHERE id = ?').bind(id).first<StudyFile>();
}

export async function createFile(input: {
  courseId: number;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  extractedText?: string;
  extractionStatus?: string;
}): Promise<StudyFile> {
  const db = getDb();
  const result = await db.prepare(`
    INSERT INTO files (course_id, original_name, stored_name, mime_type, size_bytes, storage_path, extracted_text, extraction_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    input.courseId,
    input.originalName,
    input.storedName,
    input.mimeType,
    input.sizeBytes,
    input.storagePath,
    input.extractedText ?? '',
    input.extractionStatus ?? 'pending',
  ).run();
  const file = await db.prepare('SELECT * FROM files WHERE id = ?')
    .bind(result.meta.last_row_id).first<StudyFile>();
  return file!;
}

export async function updateFileExtraction(id: number, text: string, status: 'done' | 'failed'): Promise<void> {
  const db = getDb();
  await db.prepare(
    'UPDATE files SET extracted_text = ?, extraction_status = ? WHERE id = ?',
  ).bind(text, status, id).run();
}

export async function deleteFile(id: number): Promise<boolean> {
  const db = getDb();
  const file = await db.prepare('SELECT * FROM files WHERE id = ?').bind(id).first<StudyFile>();
  if (!file) return false;

  await db.batch([
    db.prepare('DELETE FROM notes WHERE source_type = ? AND source_id = ?').bind('file', id),
    db.prepare('DELETE FROM flashcards WHERE source_type = ? AND source_id = ?').bind('file', id),
    db.prepare('DELETE FROM files WHERE id = ?').bind(id),
  ]);

  await deleteUploadedFile(file.storage_path);
  return true;
}
