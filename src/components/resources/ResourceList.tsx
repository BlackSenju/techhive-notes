'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Resource } from '@/lib/types';

function ResourceIcon({ type }: { type: string }) {
  if (type === 'youtube') return <span className="text-red-500 text-lg">&#x25B6;&#xFE0F;</span>;
  return <span className="text-blue-500 text-lg">&#x1F310;</span>;
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    ready: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
    fetching: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
    failed: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
    not_fetched: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors[status] ?? colors.not_fetched}`}>
      {status.replace('_', ' ')}
    </span>
  );
}

export default function ResourceList({ courseId }: { courseId: number }) {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showTranscript, setShowTranscript] = useState<number | null>(null);
  const [transcriptText, setTranscriptText] = useState('');

  // Form state
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchResources = useCallback(async () => {
    try {
      const res = await fetch(`/api/courses/${courseId}/resources`);
      const json = await res.json();
      if (json.success) setResources(json.data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchResources();
  }, [fetchResources]);

  const isYouTubeUrl = (u: string) => /youtube\.com\/watch|youtu\.be\//.test(u);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      const type = isYouTubeUrl(url) ? 'youtube' : 'website';
      const res = await fetch(`/api/courses/${courseId}/resources`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim(), type, title: title.trim() }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setUrl('');
      setTitle('');
      setShowForm(false);
      fetchResources();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add resource');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFetchContent = async (resourceId: number) => {
    setError('');
    try {
      const res = await fetch(`/api/resources/${resourceId}/fetch-content`, { method: 'POST' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      fetchResources();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch content');
    }
  };

  const handleSaveTranscript = async (resourceId: number) => {
    setError('');
    try {
      const res = await fetch(`/api/resources/${resourceId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript_text: transcriptText.trim(), status: 'ready' }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setShowTranscript(null);
      setTranscriptText('');
      fetchResources();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transcript');
    }
  };

  const handleDelete = async (resourceId: number) => {
    if (!confirm('Delete this resource and associated notes?')) return;
    try {
      const res = await fetch(`/api/resources/${resourceId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      fetchResources();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  if (loading) return <p className="text-sm text-[var(--muted-fg)]">Loading resources...</p>;

  return (
    <div className="space-y-4">
      {/* Add resource button / form */}
      <div className="flex justify-end">
        <button
          onClick={() => setShowForm(!showForm)}
          className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] hover:opacity-90 transition-opacity"
        >
          {showForm ? 'Cancel' : '+ Add Resource'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleAdd} className="space-y-2 rounded-lg border border-[var(--border)] p-4">
          <input
            type="url"
            placeholder="https://example.com or YouTube URL"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            required
          />
          <input
            type="text"
            placeholder="Title (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
          {url && isYouTubeUrl(url) && (
            <p className="text-xs text-[var(--muted-fg)]">
              YouTube detected — you&apos;ll paste the transcript after adding.
            </p>
          )}
          <button
            type="submit"
            disabled={submitting || !url.trim()}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {submitting ? 'Adding...' : 'Add Resource'}
          </button>
        </form>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-lg bg-[var(--destructive)]/10 px-4 py-2 text-sm text-[var(--destructive)]">
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-2 font-bold">&times;</button>
        </div>
      )}

      {/* Transcript modal */}
      {showTranscript !== null && (
        <div className="rounded-lg border border-[var(--border)] p-4 space-y-3">
          <h3 className="text-sm font-semibold">Paste Transcript</h3>
          <textarea
            value={transcriptText}
            onChange={(e) => setTranscriptText(e.target.value)}
            placeholder="Paste the YouTube transcript text here..."
            rows={8}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)] resize-y"
          />
          <div className="flex gap-2">
            <button
              onClick={() => handleSaveTranscript(showTranscript)}
              disabled={!transcriptText.trim()}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50"
            >
              Save Transcript
            </button>
            <button
              onClick={() => { setShowTranscript(null); setTranscriptText(''); }}
              className="rounded-lg px-4 py-2 text-sm hover:bg-[var(--muted)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Resource list */}
      {resources.length === 0 ? (
        <p className="text-center text-sm text-[var(--muted-fg)] py-8">
          No resources added yet. Add a website URL or YouTube link.
        </p>
      ) : (
        <div className="space-y-2">
          {resources.map((resource) => (
            <div
              key={resource.id}
              className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <ResourceIcon type={resource.type} />
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{resource.title || resource.url}</p>
                  <div className="flex items-center gap-2 text-xs text-[var(--muted-fg)]">
                    <span className="truncate max-w-[200px]">{resource.url}</span>
                    <StatusBadge status={resource.status} />
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {resource.type === 'website' && resource.status === 'not_fetched' && (
                  <button
                    onClick={() => handleFetchContent(resource.id)}
                    className="rounded-md px-2 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)]/10 transition-colors"
                  >
                    Fetch
                  </button>
                )}
                {resource.type === 'youtube' && resource.status === 'not_fetched' && (
                  <button
                    onClick={() => setShowTranscript(resource.id)}
                    className="rounded-md px-2 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)]/10 transition-colors"
                  >
                    Add Transcript
                  </button>
                )}
                <button
                  onClick={() => handleDelete(resource.id)}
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
