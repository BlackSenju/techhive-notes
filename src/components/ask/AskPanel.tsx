'use client';

import { useState } from 'react';

interface AskResult {
  content: string;
  citations: Array<{
    snippet: string;
    source_type: string;
    source_id: number;
    source_name: string;
  }>;
  sourcesUsed: number[];
  remaining?: number;
}

export default function AskPanel({ courseId }: { courseId?: number }) {
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<AskResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<Array<{ question: string; answer: AskResult }>>([]);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || loading) return;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const body: Record<string, string | number> = { question: question.trim() };
      if (courseId) body.course_id = courseId;

      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);

      const answer = json.data as AskResult;
      setResult(answer);
      setHistory((prev) => [{ question: question.trim(), answer }, ...prev]);
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get answer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Question input */}
      <form onSubmit={handleAsk} className="flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question about your materials..."
          className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
          disabled={loading}
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50 flex-shrink-0"
        >
          {loading ? 'Thinking...' : 'Ask'}
        </button>
      </form>

      {error && (
        <div className="flex items-center justify-between rounded-lg bg-[var(--destructive)]/10 px-4 py-2 text-sm text-[var(--destructive)]">
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-2 font-bold">&times;</button>
        </div>
      )}

      {/* Current result */}
      {result && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 space-y-3">
          <div
            className="text-sm leading-relaxed"
            dangerouslySetInnerHTML={{
              __html: result.content
                .replace(/\n/g, '<br>')
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(
                  /\[Source (\d+)\]/g,
                  '<span class="inline-flex items-center rounded bg-[var(--accent)]/10 px-1 py-0.5 text-xs font-medium text-[var(--accent)]">Source $1</span>'
                )
            }}
          />

          {/* Citations */}
          {result.citations.length > 0 && (
            <div className="border-t border-[var(--border)] pt-3">
              <p className="text-xs font-semibold text-[var(--muted-fg)] mb-2">Sources:</p>
              <div className="flex flex-wrap gap-2">
                {result.citations.map((c, i) => (
                  <span
                    key={i}
                    className="rounded bg-[var(--muted)] px-2 py-1 text-xs"
                    title={c.snippet}
                  >
                    {c.source_name} ({c.source_type})
                  </span>
                ))}
              </div>
            </div>
          )}

          {result.remaining !== undefined && (
            <p className="text-xs text-[var(--muted-fg)]">
              {result.remaining} AI queries remaining today
            </p>
          )}
        </div>
      )}

      {/* History */}
      {history.length > 1 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-[var(--muted-fg)]">Previous Questions</h3>
          {history.slice(1, 6).map((h, i) => (
            <div key={i} className="rounded-lg border border-[var(--border)] p-3">
              <p className="text-xs font-medium mb-1">{h.question}</p>
              <p className="text-xs text-[var(--muted-fg)] line-clamp-3">
                {h.answer.content.slice(0, 200)}...
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Help text */}
      {!result && history.length === 0 && (
        <div className="text-center py-8">
          <span className="text-4xl">&#x1F50D;</span>
          <p className="text-sm font-medium mt-2">Ask My Materials</p>
          <p className="text-xs text-[var(--muted-fg)] mt-1 max-w-md mx-auto">
            Ask questions about your uploaded files and resources.
            Answers are grounded in your materials with source citations.
            {!courseId && ' Searches across all courses.'}
          </p>
        </div>
      )}
    </div>
  );
}
