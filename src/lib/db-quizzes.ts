import { getDb } from './db';
import type { Quiz, QuizAttempt } from './types';

export async function getQuizzesByCourse(courseId: number): Promise<Quiz[]> {
  const db = getDb();
  const { results } = await db.prepare(
    'SELECT * FROM quizzes WHERE course_id = ? ORDER BY created_at DESC',
  ).bind(courseId).all<Quiz>();
  return results;
}

export async function getQuizById(id: number): Promise<Quiz | null> {
  const db = getDb();
  return db.prepare('SELECT * FROM quizzes WHERE id = ?').bind(id).first<Quiz>();
}

export async function createQuiz(input: {
  courseId: number;
  title: string;
  quizType: string;
  questionsJson: string;
  citationsJson?: string;
}): Promise<Quiz> {
  const db = getDb();
  const result = await db.prepare(`
    INSERT INTO quizzes (course_id, title, quiz_type, questions_json, citations_json)
    VALUES (?, ?, ?, ?, ?)
  `).bind(
    input.courseId,
    input.title,
    input.quizType,
    input.questionsJson,
    input.citationsJson ?? '[]',
  ).run();
  const quiz = await db.prepare('SELECT * FROM quizzes WHERE id = ?')
    .bind(result.meta.last_row_id).first<Quiz>();
  return quiz!;
}

export async function getAttemptsByQuiz(quizId: number): Promise<QuizAttempt[]> {
  const db = getDb();
  const { results } = await db.prepare(
    'SELECT * FROM quiz_attempts WHERE quiz_id = ? ORDER BY created_at DESC',
  ).bind(quizId).all<QuizAttempt>();
  return results;
}

export async function createAttempt(input: {
  quizId: number;
  score: number;
  totalQuestions: number;
  answersJson: string;
}): Promise<QuizAttempt> {
  const db = getDb();
  const result = await db.prepare(`
    INSERT INTO quiz_attempts (quiz_id, score, total_questions, answers_json)
    VALUES (?, ?, ?, ?)
  `).bind(input.quizId, input.score, input.totalQuestions, input.answersJson).run();
  const attempt = await db.prepare('SELECT * FROM quiz_attempts WHERE id = ?')
    .bind(result.meta.last_row_id).first<QuizAttempt>();
  return attempt!;
}

export async function deleteQuiz(id: number): Promise<boolean> {
  const db = getDb();
  await db.prepare('DELETE FROM quiz_attempts WHERE quiz_id = ?').bind(id).run();
  const result = await db.prepare('DELETE FROM quizzes WHERE id = ?').bind(id).run();
  return result.meta.changes > 0;
}
