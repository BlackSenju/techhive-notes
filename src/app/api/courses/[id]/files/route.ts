import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getFilesByCourse, createFile, updateFileExtraction } from '@/lib/db-files';
import { validateFile, saveUploadedFile, getUploadedFile } from '@/lib/upload';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/constants';
import { extractTextContent } from '@/lib/parsers/text-parser';
import { extractPdfText } from '@/lib/parsers/pdf-parser';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: RouteContext) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const { id } = await ctx.params;
    const courseId = parseInt(id, 10);
    if (isNaN(courseId)) return apiError('Invalid course ID');

    const owns = await verifyCourseOwnership(courseId, user.id);
    if (!owns) return apiError('Course not found', 404);

    const files = await getFilesByCourse(courseId);
    return apiSuccess(files);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch files';
    return apiError(message, 500);
  }
}

export async function POST(req: NextRequest, ctx: RouteContext) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const { id } = await ctx.params;
    const courseId = parseInt(id, 10);
    if (isNaN(courseId)) return apiError('Invalid course ID');

    // Verify course ownership
    const owns = await verifyCourseOwnership(courseId, user.id);
    if (!owns) return apiError('Course not found', 404);

    // Rate limit
    const rateCheck = checkRateLimit(`upload:${courseId}`, RATE_LIMITS.upload);
    if (!rateCheck.allowed) {
      return apiError(
        `Upload rate limit reached. Try again in ${Math.ceil(rateCheck.resetMs / 60000)} minutes.`,
        429,
      );
    }

    // Parse form data
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) return apiError('No file provided');

    // Validate
    const validationError = validateFile(file);
    if (validationError) return apiError(validationError.error);

    // Save to R2
    const saved = await saveUploadedFile(file, courseId);

    // Create DB record
    const dbFile = await createFile({
      courseId,
      originalName: file.name,
      storedName: saved.storedName,
      mimeType: saved.mimeType,
      sizeBytes: saved.sizeBytes,
      storagePath: saved.storagePath,
      extractionStatus: 'extracting',
    });

    // Extract text
    try {
      const fileData = await getUploadedFile(saved.storagePath);
      if (!fileData) {
        await updateFileExtraction(dbFile.id, '', 'failed');
        return apiSuccess({ ...dbFile, extraction_status: 'failed' }, 201);
      }

      const buffer = Buffer.from(fileData);
      let text = '';

      if (saved.mimeType === 'application/pdf') {
        text = await extractPdfText(buffer);
      } else {
        text = extractTextContent(buffer);
      }

      await updateFileExtraction(dbFile.id, text, text.length > 0 ? 'done' : 'failed');

      return apiSuccess({
        ...dbFile,
        extracted_text: text,
        extraction_status: text.length > 0 ? 'done' : 'failed',
      }, 201);
    } catch {
      await updateFileExtraction(dbFile.id, '', 'failed');
      // Still return the file even if extraction failed
      return apiSuccess({ ...dbFile, extraction_status: 'failed' }, 201);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to upload file';
    return apiError(message, 500);
  }
}
