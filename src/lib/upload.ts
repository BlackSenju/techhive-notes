import { getCloudflareContext } from '@opennextjs/cloudflare';
import { v4 as uuidv4 } from 'uuid';
import { MAX_FILE_SIZE, ALLOWED_MIME_TYPES, ALLOWED_EXTENSIONS } from './constants';

interface UploadResult {
  storedName: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
}

interface UploadError {
  error: string;
}

function getExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot).toLowerCase() : '';
}

function getR2Bucket(): R2Bucket {
  const { env } = getCloudflareContext();
  return env.STORAGE;
}

export function validateFile(file: File): UploadError | null {
  if (file.size === 0) {
    return { error: 'File is empty' };
  }
  if (file.size > MAX_FILE_SIZE) {
    return { error: `File too large. Maximum size is ${MAX_FILE_SIZE / (1024 * 1024)} MB` };
  }

  const ext = getExtension(file.name);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { error: `File type "${ext}" not allowed. Accepted: ${[...ALLOWED_EXTENSIONS].join(', ')}` };
  }

  const mime = file.type || '';
  if (mime && !ALLOWED_MIME_TYPES.has(mime)) {
    const extMimeMap: Record<string, string> = {
      '.txt': 'text/plain',
      '.md': 'text/markdown',
      '.pdf': 'application/pdf',
    };
    if (!extMimeMap[ext]) {
      return { error: `MIME type "${mime}" not allowed` };
    }
  }

  return null;
}

export async function saveUploadedFile(
  file: File,
  courseId: number,
): Promise<UploadResult> {
  const ext = getExtension(file.name);
  const storedName = `${uuidv4()}${ext}`;
  const r2Key = `${courseId}/${storedName}`;

  const bucket = getR2Bucket();
  const arrayBuffer = await file.arrayBuffer();

  await bucket.put(r2Key, arrayBuffer, {
    httpMetadata: {
      contentType: file.type || (ext === '.pdf' ? 'application/pdf' : 'text/plain'),
    },
    customMetadata: {
      originalName: file.name,
      courseId: String(courseId),
    },
  });

  const mimeType = file.type || (ext === '.pdf' ? 'application/pdf' : 'text/plain');

  return {
    storedName,
    storagePath: r2Key,
    mimeType,
    sizeBytes: file.size,
  };
}

export async function getUploadedFile(storagePath: string): Promise<ArrayBuffer | null> {
  const bucket = getR2Bucket();
  const obj = await bucket.get(storagePath);
  return obj ? await obj.arrayBuffer() : null;
}

export async function deleteUploadedFile(storagePath: string): Promise<void> {
  try {
    const bucket = getR2Bucket();
    await bucket.delete(storagePath);
  } catch {
    // Best-effort deletion
  }
}
