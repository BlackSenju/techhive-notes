import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getNotesByCourse, createNote } from '@/lib/db-notes';
import { getFilesByCourse } from '@/lib/db-files';
import { getResourcesByCourse } from '@/lib/db-resources';
import { generateNotes } from '@/lib/ai/note-generator';
import { checkAndIncrementAi } from '@/lib/db-ai-state';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS, NOTE_TYPES } from '@/lib/constants';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';
import type { SourceMaterial } from '@/lib/ai/grounded-generation';
import type { NoteType } from '@/lib/constants';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const courseId = parseInt(id, 10);
  if (isNaN(courseId)) return apiError('Invalid course ID', 400);

  const owns = await verifyCourseOwnership(courseId, user.id);
  if (!owns) return apiError('Course not found', 404);

  const notes = await getNotesByCourse(courseId);
  return apiSuccess(notes);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const courseId = parseInt(id, 10);
  if (isNaN(courseId)) return apiError('Invalid course ID', 400);

  const owns = await verifyCourseOwnership(courseId, user.id);
  if (!owns) return apiError('Course not found', 404);

  const body = await req.json();
  const { note_type, source_ids } = body;

  // Validate note type
  if (!NOTE_TYPES.includes(note_type)) {
    return apiError(`Invalid note type. Must be one of: ${NOTE_TYPES.join(', ')}`, 400);
  }

  // Rate limit
  const rateCheck = checkRateLimit('generate', RATE_LIMITS.generate);
  if (!rateCheck.allowed) {
    return apiError(`Rate limit exceeded. Try again in ${Math.ceil(rateCheck.resetMs / 1000)}s`, 429);
  }

  // AI daily cap
  const aiCheck = await checkAndIncrementAi();
  if (!aiCheck.allowed) {
    return apiError(`Daily AI limit reached (${aiCheck.cap}/day). Resets at midnight.`, 429);
  }

  // Gather source materials from files and resources
  const sources: SourceMaterial[] = [];
  const files = await getFilesByCourse(courseId);
  const resources = await getResourcesByCourse(courseId);

  // If specific source_ids provided, filter; otherwise use all
  if (source_ids && Array.isArray(source_ids) && source_ids.length > 0) {
    for (const sid of source_ids) {
      const file = files.find((f) => f.id === sid.id && sid.type === 'file');
      if (file && file.extracted_text) {
        sources.push({ id: file.id, type: 'file', name: file.original_name, content: file.extracted_text });
      }
      const resource = resources.find((r) => r.id === sid.id && sid.type === 'resource');
      if (resource) {
        const text = resource.content_text || resource.transcript_text;
        if (text) {
          sources.push({ id: resource.id, type: 'resource', name: resource.title || resource.url, content: text });
        }
      }
    }
  } else {
    // Use all available materials
    for (const file of files) {
      if (file.extracted_text) {
        sources.push({ id: file.id, type: 'file', name: file.original_name, content: file.extracted_text });
      }
    }
    for (const resource of resources) {
      const text = resource.content_text || resource.transcript_text;
      if (text) {
        sources.push({ id: resource.id, type: 'resource', name: resource.title || resource.url, content: text });
      }
    }
  }

  if (sources.length === 0) {
    return apiError('No source materials with extracted text found. Upload files or add resources first.', 400);
  }

  try {
    const result = await generateNotes(sources, note_type as NoteType);

    // Need course name for the title — we already verified ownership, so get it
    const { getCourseById } = await import('@/lib/db-courses');
    const course = await getCourseById(courseId, user.id);

    const note = await createNote({
      courseId,
      sourceType: 'course',
      sourceId: courseId,
      title: `${note_type.replace('_', ' ')} — ${course?.name ?? 'Course'}`,
      content: result.content,
      noteType: note_type as NoteType,
      citationsJson: JSON.stringify(result.citations),
      generatedBy: 'ai',
    });

    return apiSuccess({ note, remaining: aiCheck.remaining }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Note generation failed';
    return apiError(message, 500);
  }
}
