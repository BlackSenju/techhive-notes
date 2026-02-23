import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getFileById, deleteFile } from '@/lib/db-files';
import { getUploadedFile } from '@/lib/upload';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: RouteContext) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const { id } = await ctx.params;
    const fileId = parseInt(id, 10);
    if (isNaN(fileId)) return apiError('Invalid file ID');

    const file = await getFileById(fileId);
    if (!file) return apiError('File not found', 404);

    // Verify the file's course belongs to this user
    const owns = await verifyCourseOwnership(file.course_id, user.id);
    if (!owns) return apiError('File not found', 404);

    // Read file from R2
    const buffer = await getUploadedFile(file.storage_path);
    if (!buffer) {
      return apiError('File not found in storage', 404);
    }

    return new Response(buffer, {
      headers: {
        'Content-Type': file.mime_type,
        'Content-Disposition': `attachment; filename="${encodeURIComponent(file.original_name)}"`,
        'Content-Length': String(buffer.byteLength),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to download file';
    return apiError(message, 500);
  }
}

export async function DELETE(req: NextRequest, ctx: RouteContext) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return apiError('Unauthorized', 401);

    const { id } = await ctx.params;
    const fileId = parseInt(id, 10);
    if (isNaN(fileId)) return apiError('Invalid file ID');

    const file = await getFileById(fileId);
    if (!file) return apiError('File not found', 404);

    // Verify the file's course belongs to this user
    const owns = await verifyCourseOwnership(file.course_id, user.id);
    if (!owns) return apiError('File not found', 404);

    const deleted = await deleteFile(fileId);
    if (!deleted) return apiError('File not found', 404);

    return apiSuccess({ message: 'File deleted' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete file';
    return apiError(message, 500);
  }
}
