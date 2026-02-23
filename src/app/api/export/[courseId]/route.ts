import { NextRequest } from 'next/server';
import { apiError } from '@/lib/api-response';
import { getCourseById } from '@/lib/db-courses';
import { generateHtmlStudyPack, generateFlashcardsCsv } from '@/lib/export';
import { getCurrentUser } from '@/lib/auth/helpers';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ courseId: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { courseId: courseIdStr } = await params;
  const courseId = parseInt(courseIdStr, 10);
  if (isNaN(courseId)) return apiError('Invalid course ID', 400);

  const course = await getCourseById(courseId, user.id);
  if (!course) return apiError('Course not found', 404);

  const format = req.nextUrl.searchParams.get('format') ?? 'html';

  if (format === 'csv') {
    const csv = await generateFlashcardsCsv(courseId, user.id);
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(course.name)}-flashcards.csv"`,
      },
    });
  }

  // Default: HTML study pack
  const html = await generateHtmlStudyPack(courseId, user.id);
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': `inline; filename="${encodeURIComponent(course.name)}-study-pack.html"`,
    },
  });
}
