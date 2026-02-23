'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Flashcard } from '@/lib/types';

function DifficultyBadge({ difficulty }: { difficulty: string }) {
  const colors: Record<string, string> = {
    easy: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
    medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
    hard: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors[difficulty] ?? colors.medium}`}>
      {difficulty}
    </span>
  );
}

export default function FlashcardViewer({ courseId }: { courseId: number }) {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [mode, setMode] = useState<'browse' | 'study'>('browse');

  const fetchCards = useCallback(async () => {
    try {
      const res = await fetch(`/api/courses/${courseId}/flashcards`);
      const json = await res.json();
      if (json.success) setCards(json.data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchCards();
  }, [fetchCards]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await fetch(`/api/courses/${courseId}/flashcards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      fetchCards();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleReview = async (correct: boolean) => {
    const card = cards[currentIdx];
    if (!card) return;
    try {
      await fetch(`/api/flashcards/${card.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ correct }),
      });
    } catch {
      // silent — best effort
    }
    setFlipped(false);
    setCurrentIdx((prev) => (prev + 1) % cards.length);
  };

  if (loading) return <p className="text-sm text-[var(--muted-fg)]">Loading flashcards...</p>;

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode('browse')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${mode === 'browse' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'hover:bg-[var(--muted)]'}`}
          >
            Browse ({cards.length})
          </button>
          <button
            onClick={() => { setMode('study'); setCurrentIdx(0); setFlipped(false); }}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${mode === 'study' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'hover:bg-[var(--muted)]'}`}
            disabled={cards.length === 0}
          >
            Study Mode
          </button>
        </div>
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50"
        >
          {generating ? 'Generating...' : 'Generate Flashcards'}
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg bg-[var(--destructive)]/10 px-4 py-2 text-sm text-[var(--destructive)]">
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-2 font-bold">&times;</button>
        </div>
      )}

      {cards.length === 0 ? (
        <p className="text-center text-sm text-[var(--muted-fg)] py-8">
          No flashcards yet. Upload materials, then generate flashcards.
        </p>
      ) : mode === 'study' ? (
        /* Study mode — single card view */
        <div className="flex flex-col items-center">
          <p className="text-xs text-[var(--muted-fg)] mb-3">
            Card {currentIdx + 1} of {cards.length}
          </p>
          <div
            onClick={() => setFlipped(!flipped)}
            className="w-full max-w-lg cursor-pointer rounded-xl border-2 border-[var(--border)] bg-[var(--card)] p-8 text-center min-h-[200px] flex flex-col items-center justify-center transition-all hover:shadow-md"
          >
            <p className="text-xs text-[var(--muted-fg)] mb-2">
              {flipped ? 'Answer' : 'Question'} — click to flip
            </p>
            <p className="text-base font-medium">
              {flipped ? cards[currentIdx].back : cards[currentIdx].front}
            </p>
            <DifficultyBadge difficulty={cards[currentIdx].difficulty} />
          </div>
          {flipped && (
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => handleReview(false)}
                className="rounded-lg border border-red-300 px-6 py-2 text-sm font-medium text-[var(--destructive)] hover:bg-red-50 dark:hover:bg-red-950"
              >
                Got it wrong
              </button>
              <button
                onClick={() => handleReview(true)}
                className="rounded-lg border border-green-300 px-6 py-2 text-sm font-medium text-green-600 hover:bg-green-50 dark:hover:bg-green-950"
              >
                Got it right
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Browse mode — list all */
        <div className="grid gap-3 sm:grid-cols-2">
          {cards.map((card) => (
            <div key={card.id} className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
              <div className="flex items-start justify-between mb-2">
                <DifficultyBadge difficulty={card.difficulty} />
                <span className="text-xs text-[var(--muted-fg)]">
                  {card.times_correct + card.times_wrong > 0
                    ? `${card.times_correct}/${card.times_correct + card.times_wrong} correct`
                    : 'Not reviewed'}
                </span>
              </div>
              <p className="text-sm font-medium mb-1">{card.front}</p>
              <p className="text-sm text-[var(--muted-fg)]">{card.back}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
