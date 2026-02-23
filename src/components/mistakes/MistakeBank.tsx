'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Mistake } from '@/lib/types';

export default function MistakeBank({ courseId }: { courseId: number }) {
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMistakes = useCallback(async () => {
    try {
      const res = await fetch(`/api/mistakes?courseId=${courseId}`);
      const json = await res.json();
      if (json.success) setMistakes(json.data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchMistakes();
  }, [fetchMistakes]);

  const handleReview = async (mistakeId: number) => {
    setError('');
    try {
      const res = await fetch(`/api/mistakes/${mistakeId}`, { method: 'PATCH' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      fetchMistakes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review failed');
    }
  };

  const handleDelete = async (mistakeId: number) => {
    try {
      const res = await fetch(`/api/mistakes/${mistakeId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      fetchMistakes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  if (loading) return <p className="text-sm text-[var(--muted-fg)]">Loading mistakes...</p>;

  const dueForReview = mistakes.filter(
    (m) => m.next_review && new Date(m.next_review) <= new Date()
  );
  const upcoming = mistakes.filter(
    (m) => !m.next_review || new Date(m.next_review) > new Date()
  );

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-center justify-between rounded-lg bg-[var(--destructive)]/10 px-4 py-2 text-sm text-[var(--destructive)]">
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-2 font-bold">&times;</button>
        </div>
      )}

      {mistakes.length === 0 ? (
        <p className="text-center text-sm text-[var(--muted-fg)] py-8">
          No mistakes recorded yet. Take a quiz or study flashcards — wrong answers appear here.
        </p>
      ) : (
        <>
          {dueForReview.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
                <span className="text-amber-500">&#x26A0;&#xFE0F;</span>
                Due for Review ({dueForReview.length})
              </h3>
              <div className="space-y-2">
                {dueForReview.map((m) => (
                  <MistakeCard
                    key={m.id}
                    mistake={m}
                    onReview={handleReview}
                    onDelete={handleDelete}
                    isDue
                  />
                ))}
              </div>
            </div>
          )}

          {upcoming.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold mb-2">
                All Mistakes ({upcoming.length})
              </h3>
              <div className="space-y-2">
                {upcoming.map((m) => (
                  <MistakeCard
                    key={m.id}
                    mistake={m}
                    onReview={handleReview}
                    onDelete={handleDelete}
                    isDue={false}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function MistakeCard({
  mistake,
  onReview,
  onDelete,
  isDue,
}: {
  mistake: Mistake;
  onReview: (id: number) => void;
  onDelete: (id: number) => void;
  isDue: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`rounded-lg border bg-[var(--card)] px-4 py-3 ${
      isDue ? 'border-amber-300 dark:border-amber-700' : 'border-[var(--border)]'
    }`}>
      <div className="flex items-start justify-between gap-3">
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-left flex-1 min-w-0"
        >
          <p className="text-sm font-medium">{mistake.question}</p>
          <div className="flex items-center gap-2 mt-1 text-xs text-[var(--muted-fg)]">
            <span>Reviewed {mistake.reviewed_count}x</span>
            {mistake.source_type && (
              <span>from {mistake.source_type}</span>
            )}
          </div>
        </button>
        <div className="flex gap-1 flex-shrink-0">
          <button
            onClick={() => onReview(mistake.id)}
            className="rounded-md px-2 py-1 text-xs font-medium text-green-600 hover:bg-green-50 dark:hover:bg-green-950"
            title="Mark as reviewed"
          >
            Reviewed
          </button>
          <button
            onClick={() => onDelete(mistake.id)}
            className="rounded-md px-2 py-1 text-xs text-[var(--destructive)] hover:bg-red-50 dark:hover:bg-red-950"
          >
            Remove
          </button>
        </div>
      </div>
      {expanded && (
        <div className="mt-3 border-t border-[var(--border)] pt-3 space-y-2 text-sm">
          <div>
            <span className="font-medium text-green-600">Correct: </span>
            <span>{mistake.correct_answer}</span>
          </div>
          <div>
            <span className="font-medium text-red-500">Your answer: </span>
            <span>{mistake.user_answer}</span>
          </div>
          {mistake.why_missed && (
            <div>
              <span className="font-medium">Why missed: </span>
              <span className="text-[var(--muted-fg)]">{mistake.why_missed}</span>
            </div>
          )}
          {mistake.next_review && (
            <p className="text-xs text-[var(--muted-fg)]">
              Next review: {new Date(mistake.next_review).toLocaleDateString()}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
