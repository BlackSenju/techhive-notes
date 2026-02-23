'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { StudyFile } from '@/lib/types';

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function FileIcon({ mimeType }: { mimeType: string }) {
  if (mimeType === 'application/pdf') {
    return <span className="text-red-500 text-lg">&#x1F4D5;</span>;
  }
  return <span className="text-blue-500 text-lg">&#x1F4C4;</span>;
}

export default function FileList({
  courseId,
  onNotesGenerated,
}: {
  courseId: number;
  onNotesGenerated?: () => void;
}) {
  const [files, setFiles] = useState<StudyFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchFiles = useCallback(async () => {
    try {
      const res = await fetch(`/api/courses/${courseId}/files`);
      const json = await res.json();
      if (json.success) setFiles(json.data);
    } catch {
      // Silently handle
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchFiles();
  }, [fetchFiles]);

  const uploadFile = async (file: File) => {
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`/api/courses/${courseId}/files`, {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      fetchFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) uploadFile(file);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDelete = async (fileId: number) => {
    if (!confirm('Delete this file? Associated notes will also be removed.')) return;
    try {
      const res = await fetch(`/api/files/${fileId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      fetchFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  // onNotesGenerated is used by parent to switch tabs
  void onNotesGenerated;

  if (loading) {
    return <div className="text-sm text-[var(--muted-fg)]">Loading files...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
          dragOver
            ? 'border-[var(--accent)] bg-[var(--accent)]/5'
            : 'border-[var(--border)] hover:border-[var(--accent)]/50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.pdf"
          onChange={handleFileInput}
          className="hidden"
        />
        <p className="text-sm font-medium">
          {uploading ? 'Uploading...' : 'Drop files here or click to browse'}
        </p>
        <p className="mt-1 text-xs text-[var(--muted-fg)]">
          .txt, .md, .pdf only &middot; 10 MB max
        </p>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg bg-[var(--destructive)]/10 px-4 py-2 text-sm text-[var(--destructive)]">
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-2 font-bold">&times;</button>
        </div>
      )}

      {/* File list */}
      {files.length === 0 ? (
        <p className="text-center text-sm text-[var(--muted-fg)] py-8">
          No files uploaded yet. Drag and drop to get started.
        </p>
      ) : (
        <div className="space-y-2">
          {files.map((file) => (
            <div
              key={file.id}
              className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileIcon mimeType={file.mime_type} />
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{file.original_name}</p>
                  <div className="flex gap-3 text-xs text-[var(--muted-fg)]">
                    <span>{formatSize(file.size_bytes)}</span>
                    <span>{formatDate(file.uploaded_at)}</span>
                    <span className={
                      file.extraction_status === 'done'
                        ? 'text-[var(--success)]'
                        : file.extraction_status === 'failed'
                        ? 'text-[var(--destructive)]'
                        : ''
                    }>
                      {file.extraction_status === 'done' ? 'Text extracted' :
                       file.extraction_status === 'failed' ? 'Extraction failed' :
                       'Pending extraction'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <a
                  href={`/api/files/${file.id}`}
                  download
                  className="rounded-md px-2 py-1 text-xs hover:bg-[var(--muted)] transition-colors"
                >
                  Download
                </a>
                <button
                  onClick={() => handleDelete(file.id)}
                  className="rounded-md px-2 py-1 text-xs text-[var(--destructive)] hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
