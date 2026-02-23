import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { askMaterials } from '@/lib/ai/rag-engine';
import { getFilesByCourse } from '@/lib/db-files';
import { getResourcesByCourse } from '@/lib/db-resources';
import { checkAndIncrementAi } from '@/lib/db-ai-state';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/constants';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';
import type { SourceDocument } from '@/lib/tfidf';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const body = await req.json();
  const { question, course_id } = body;

  if (!question || typeof question !== 'string' || question.trim().length < 3) {
    return apiError('Please ask a question (at least 3 characters)', 400);
  }

  // Rate limit
  const rateCheck = checkRateLimit('ask', RATE_LIMITS.ask);
  if (!rateCheck.allowed) {
    return apiError(`Rate limit exceeded. Try again in ${Math.ceil(rateCheck.resetMs / 1000)}s`, 429);
  }

  // Gather sources — from specific course or all user's courses
  const sources: SourceDocument[] = [];

  if (course_id) {
    const courseId = parseInt(course_id, 10);
    if (isNaN(courseId)) return apiError('Invalid course_id', 400);

    const owns = await verifyCourseOwnership(courseId, user.id);
    if (!owns) return apiError('Course not found', 404);

    const files = await getFilesByCourse(courseId);
    const resources = await getResourcesByCourse(courseId);

    for (const f of files) {
      if (f.extracted_text) {
        sources.push({ id: f.id, type: 'file', name: f.original_name, content: f.extracted_text });
      }
    }
    for (const r of resources) {
      const text = r.content_text || r.transcript_text;
      if (text) {
        sources.push({ id: r.id, type: 'resource', name: r.title || r.url, content: text });
      }
    }
  } else {
    // Search across all of THIS USER's courses
    const { getDb } = await import('@/lib/db');
    const db = getDb();
    const allFilesResult = await db.prepare(`
      SELECT f.* FROM files f
      JOIN courses c ON c.id = f.course_id
      WHERE c.deleted_at IS NULL AND c.user_id = ?
        AND f.extraction_status = 'done' AND f.extracted_text != ''
    `).bind(user.id).all();
    const allFiles = allFilesResult.results as Array<{ id: number; original_name: string; extracted_text: string }>;

    for (const f of allFiles) {
      sources.push({ id: f.id, type: 'file', name: f.original_name, content: f.extracted_text });
    }

    const allResourcesResult = await db.prepare(`
      SELECT r.* FROM resources r
      JOIN courses c ON c.id = r.course_id
      WHERE c.deleted_at IS NULL AND c.user_id = ?
        AND r.status = 'ready'
    `).bind(user.id).all();
    const allResources = allResourcesResult.results as Array<{ id: number; title: string; url: string; content_text: string; transcript_text: string }>;

    for (const r of allResources) {
      const text = r.content_text || r.transcript_text;
      if (text) {
        sources.push({ id: r.id, type: 'resource', name: r.title || r.url, content: text });
      }
    }
  }

  if (sources.length === 0) {
    return apiSuccess({
      content: 'No source materials available. Upload files or add resources first.',
      citations: [],
      sourcesUsed: [],
    });
  }

  // Check if AI needed (TF-IDF might return "not found" without AI call)
  const { tfidfRetrieve } = await import('@/lib/tfidf');
  const chunks = tfidfRetrieve(question.trim(), sources, 10, 0.05);

  if (chunks.length === 0) {
    // No relevant chunks found — no AI call needed
    return apiSuccess({
      content: 'This information was not found in your materials.',
      citations: [],
      sourcesUsed: [],
    });
  }

  // AI call needed — check daily cap
  const aiCheck = await checkAndIncrementAi();
  if (!aiCheck.allowed) {
    return apiError(`Daily AI limit reached (${aiCheck.cap}/day). Resets at midnight.`, 429);
  }

  try {
    const result = await askMaterials(question.trim(), sources);
    return apiSuccess({ ...result, remaining: aiCheck.remaining });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to answer question';
    return apiError(message, 500);
  }
}
