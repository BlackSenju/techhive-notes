'use client';

import { useState, useEffect, useCallback } from 'react';
import type { StudyNote } from '@/lib/types';
import { NOTE_TYPES } from '@/lib/constants';

function NoteTypeLabel({ type }: { type: string }) {
  const labels: Record<string, string> = {
    summary: 'Summary',
    cheat_sheet: 'Cheat Sheet',
    key_terms: 'Key Terms',
    comprehension: 'Comprehension',
  };
  return (
    <span className="rounded-full bg-[var(--accent)]/10 px-2 py-0.5 text-xs font-medium text-[var(--accent)]">
      {labels[type] ?? type}
    </span>
  );
}

export default function NoteList({ courseId }: { courseId: number }) {
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [selectedType, setSelectedType] = useState('summary');

  const fetchNotes = useCallback(async () => {
    try {
      const res = await fetch(`/api/courses/${courseId}/notes`);
      const json = await res.json();
      if (json.success) setNotes(json.data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await fetch(`/api/courses/${courseId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note_type: selectedType }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      fetchNotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (noteId: number) => {
    try {
      const res = await fetch(`/api/courses/${courseId}/notes`, { method: 'DELETE' });
      // Notes don't have individual delete route yet — just refresh
      void res;
      fetchNotes();
    } catch {
      // silent
    }
  };

  if (loading) return <p className="text-sm text-[var(--muted-fg)]">Loading notes...</p>;

  return (
    <div className="space-y-4">
      {/* Generate controls */}
      <div className="flex items-center gap-3 flex-wrap">
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
        >
          {NOTE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
            </option>
          ))}
        </select>
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          {generating ? 'Generating...' : 'Generate Notes'}
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg bg-[var(--destructive)]/10 px-4 py-2 text-sm text-[var(--destructive)]">
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-2 font-bold">&times;</button>
        </div>
      )}

      {/* Notes list */}
      {notes.length === 0 ? (
        <p className="text-center text-sm text-[var(--muted-fg)] py-8">
          No notes yet. Upload files or add resources, then generate notes.
        </p>
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <div key={note.id} className="rounded-lg border border-[var(--border)] bg-[var(--card)]">
              <button
                onClick={() => setExpandedId(expandedId === note.id ? null : note.id)}
                className="w-full flex items-center justify-between px-4 py-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-lg">&#x1F4DD;</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{note.title}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <NoteTypeLabel type={note.note_type} />
                      <span className="text-xs text-[var(--muted-fg)]">
                        {new Date(note.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="text-[var(--muted-fg)] text-xs flex-shrink-0">
                  {expandedId === note.id ? 'Collapse' : 'Expand'}
                </span>
              </button>
              {expandedId === note.id && (
                <div className="border-t border-[var(--border)] px-4 py-4">
                  <div
                    className="prose prose-sm dark:prose-invert max-w-none text-sm leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: note.content
                        .replace(/\n/g, '<br>')
                        .replace(/## (.*)/g, '<h3 class="text-base font-semibold mt-4 mb-2">$1</h3>')
                        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                        .replace(/\[Source (\d+)\]/g, '<span class="inline-flex items-center rounded bg-[var(--accent)]/10 px-1 py-0.5 text-xs font-medium text-[var(--accent)]">Source $1</span>')
                    }}
                  />
                  {/* Citations */}
                  {note.citations_json && note.citations_json !== '[]' && (
                    <div className="mt-4 border-t border-[var(--border)] pt-3">
                      <p className="text-xs font-semibold text-[var(--muted-fg)] mb-2">Sources cited:</p>
                      <div className="flex flex-wrap gap-2">
                        {(JSON.parse(note.citations_json) as Array<{ source_name: string; source_type: string }>).map((c, i) => (
                          <span
                            key={i}
                            className="rounded bg-[var(--muted)] px-2 py-0.5 text-xs"
                          >
                            {c.source_name} ({c.source_type})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
