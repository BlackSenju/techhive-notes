import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getResourceById, updateResourceContent, deleteResource } from '@/lib/db-resources';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const resourceId = parseInt(id, 10);
  if (isNaN(resourceId)) return apiError('Invalid resource ID', 400);

  const resource = await getResourceById(resourceId);
  if (!resource) return apiError('Resource not found', 404);

  const owns = await verifyCourseOwnership(resource.course_id, user.id);
  if (!owns) return apiError('Resource not found', 404);

  return apiSuccess(resource);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const resourceId = parseInt(id, 10);
  if (isNaN(resourceId)) return apiError('Invalid resource ID', 400);

  const resource = await getResourceById(resourceId);
  if (!resource) return apiError('Resource not found', 404);

  const owns = await verifyCourseOwnership(resource.course_id, user.id);
  if (!owns) return apiError('Resource not found', 404);

  const body = await req.json();
  const { title, content_text, transcript_text, status } = body;

  await updateResourceContent(resourceId, {
    title,
    content_text,
    transcript_text,
    status,
  });

  const updated = await getResourceById(resourceId);
  return apiSuccess(updated);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(req);
  if (!user) return apiError('Unauthorized', 401);

  const { id } = await params;
  const resourceId = parseInt(id, 10);
  if (isNaN(resourceId)) return apiError('Invalid resource ID', 400);

  const resource = await getResourceById(resourceId);
  if (!resource) return apiError('Resource not found', 404);

  const owns = await verifyCourseOwnership(resource.course_id, user.id);
  if (!owns) return apiError('Resource not found', 404);

  const deleted = await deleteResource(resourceId);
  if (!deleted) return apiError('Resource not found', 404);

  return apiSuccess({ deleted: true });
}
