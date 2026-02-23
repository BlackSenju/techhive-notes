import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { getResourcesByCourse, createResource } from '@/lib/db-resources';
import { RESOURCE_TYPES } from '@/lib/constants';
import { getCurrentUser } from '@/lib/auth/helpers';
import { verifyCourseOwnership } from '@/lib/db';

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

  const resources = await getResourcesByCourse(courseId);
  return apiSuccess(resources);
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
  const { url, type, title } = body;

  if (!url || typeof url !== 'string') {
    return apiError('URL is required', 400);
  }

  // Validate URL
  try {
    new URL(url);
  } catch {
    return apiError('Invalid URL format', 400);
  }

  const resourceType = RESOURCE_TYPES.includes(type) ? type : 'website';

  const resource = await createResource({
    courseId,
    type: resourceType,
    url,
    title: title || '',
  });

  return apiSuccess(resource, 201);
}
