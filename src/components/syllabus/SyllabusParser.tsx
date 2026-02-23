'use client';

import { useState, useRef } from 'react';
import { EVENT_TYPES, PRIORITY_LEVELS } from '@/lib/constants';

interface ParsedDeadline {
  title: string;
  due_date: string;
  type: string;
  priority: string;
  enabled: boolean; // UI toggle
}

interface ParsedTopic {
  name: string;
  week_number: number | null;
  date_range_start: string | null;
  date_range_end: string | null;
  enabled: boolean;
}

type Step = 'upload' | 'preview' | 'done';

export default function SyllabusParser({ courseId }: { courseId: number }) {
  const [step, setStep] = useState<Step>('upload');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [pasteText, setPasteText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Preview data
  const [courseName, setCourseName] = useState<string | null>(null);
  const [deadlines, setDeadlines] = useState<ParsedDeadline[]>([]);
  const [topics, setTopics] = useState<ParsedTopic[]>([]);

  // Import result
  const [importResult, setImportResult] = useState<{ topics_created: number; deadlines_created: number } | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setPasteText(ev.target?.result as string ?? '');
    };
    reader.readAsText(file);
  };

  const handleParse = async () => {
    const text = pasteText.trim();
    if (text.length < 50) {
      setError('Text is too short. Paste or upload at least 50 characters of syllabus content.');
      return;
    }

    setLoading(true);
    setError('');
    setWarnings([]);

    try {
      const res = await fetch(`/api/courses/${courseId}/syllabus/parse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const json = await res.json();

      if (!json.success) throw new Error(json.error);

      const data = json.data;
      setCourseName(data.course_name);
      setWarnings(data.warnings || []);
      setDeadlines(
        (data.deadlines || []).map((d: Omit<ParsedDeadline, 'enabled'>) => ({ ...d, enabled: true })),
      );
      setTopics(
        (data.topics || []).map((t: Omit<ParsedTopic, 'enabled'>) => ({ ...t, enabled: true })),
      );
      setStep('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Parsing failed');
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    setLoading(true);
    setError('');

    try {
      const enabledDeadlines = deadlines.filter((d) => d.enabled).map(({ enabled: _, ...d }) => d);
      const enabledTopics = topics.filter((t) => t.enabled).map(({ enabled: _, ...t }) => t);

      const res = await fetch(`/api/courses/${courseId}/syllabus/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deadlines: enabledDeadlines, topics: enabledTopics }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);

      setImportResult(json.data);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setLoading(false);
    }
  };

  const toggleDeadline = (idx: number) => {
    setDeadlines((prev) => prev.map((d, i) => i === idx ? { ...d, enabled: !d.enabled } : d));
  };

  const toggleTopic = (idx: number) => {
    setTopics((prev) => prev.map((t, i) => i === idx ? { ...t, enabled: !t.enabled } : t));
  };

  const updateDeadline = (idx: number, field: keyof ParsedDeadline, value: string) => {
    setDeadlines((prev) => prev.map((d, i) => i === idx ? { ...d, [field]: value } : d));
  };

  const reset = () => {
    setStep('upload');
    setPasteText('');
    setDeadlines([]);
    setTopics([]);
    setCourseName(null);
    setWarnings([]);
    setError('');
    setImportResult(null);
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-center justify-between rounded-lg bg-[var(--destructive)]/10 px-4 py-2 text-sm text-[var(--destructive)]">
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-2 font-bold">&times;</button>
        </div>
      )}

      {/* Step 1: Upload / Paste */}
      {step === 'upload' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.pdf"
              onChange={handleFileUpload}
              className="text-sm"
            />
          </div>
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Or paste your syllabus text here..."
            rows={8}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)] resize-y"
          />
          <button
            onClick={handleParse}
            disabled={loading || pasteText.trim().length < 50}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50"
          >
            {loading ? 'Analyzing...' : 'Parse Syllabus with AI'}
          </button>
        </div>
      )}

      {/* Step 2: Preview & Edit */}
      {step === 'preview' && (
        <div className="space-y-4">
          {courseName && (
            <p className="text-sm text-[var(--muted-fg)]">Detected course: <strong>{courseName}</strong></p>
          )}

          {warnings.length > 0 && (
            <div className="rounded-lg bg-yellow-500/10 px-4 py-2 text-sm text-yellow-700 dark:text-yellow-300">
              {warnings.map((w, i) => <p key={i}>{w}</p>)}
            </div>
          )}

          {/* Topics */}
          {topics.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Topics ({topics.filter((t) => t.enabled).length}/{topics.length})</h3>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {topics.map((topic, i) => (
                  <div key={i} className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2">
                    <input
                      type="checkbox"
                      checked={topic.enabled}
                      onChange={() => toggleTopic(i)}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <span className={`text-sm flex-1 ${!topic.enabled ? 'line-through text-[var(--muted-fg)]' : ''}`}>
                      {topic.week_number !== null && <span className="text-[var(--muted-fg)]">W{topic.week_number}: </span>}
                      {topic.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Deadlines */}
          {deadlines.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Deadlines ({deadlines.filter((d) => d.enabled).length}/{deadlines.length})</h3>
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {deadlines.map((dl, i) => (
                  <div key={i} className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2">
                    <input
                      type="checkbox"
                      checked={dl.enabled}
                      onChange={() => toggleDeadline(i)}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <input
                      type="text"
                      value={dl.title}
                      onChange={(e) => updateDeadline(i, 'title', e.target.value)}
                      className={`flex-1 bg-transparent text-sm outline-none ${!dl.enabled ? 'line-through text-[var(--muted-fg)]' : ''}`}
                    />
                    <input
                      type="date"
                      value={dl.due_date}
                      onChange={(e) => updateDeadline(i, 'due_date', e.target.value)}
                      className="bg-transparent text-xs outline-none border-b border-[var(--border)]"
                    />
                    <select
                      value={dl.type}
                      onChange={(e) => updateDeadline(i, 'type', e.target.value)}
                      className="bg-transparent text-xs outline-none"
                    >
                      {EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <select
                      value={dl.priority}
                      onChange={(e) => updateDeadline(i, 'priority', e.target.value)}
                      className="bg-transparent text-xs outline-none"
                    >
                      {PRIORITY_LEVELS.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {deadlines.length === 0 && topics.length === 0 && (
            <p className="text-sm text-[var(--muted-fg)]">No deadlines or topics found in the syllabus.</p>
          )}

          <div className="flex gap-2">
            <button
              onClick={handleImport}
              disabled={loading || (deadlines.filter((d) => d.enabled).length === 0 && topics.filter((t) => t.enabled).length === 0)}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50"
            >
              {loading ? 'Importing...' : `Import ${deadlines.filter((d) => d.enabled).length} Deadlines + ${topics.filter((t) => t.enabled).length} Topics`}
            </button>
            <button
              onClick={reset}
              className="rounded-lg px-4 py-2 text-sm hover:bg-[var(--muted)]"
            >
              Start Over
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Done */}
      {step === 'done' && importResult && (
        <div className="space-y-3">
          <div className="rounded-lg bg-green-500/10 px-4 py-3 text-sm text-green-700 dark:text-green-300">
            <p className="font-semibold">Import complete!</p>
            <p>{importResult.deadlines_created} deadlines and {importResult.topics_created} topics added.</p>
          </div>
          <button
            onClick={reset}
            className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm hover:bg-[var(--muted)]"
          >
            Parse Another Syllabus
          </button>
        </div>
      )}
    </div>
  );
}
