'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Deadline } from '@/lib/types';
import { EVENT_TYPES, PRIORITY_LEVELS } from '@/lib/constants';

function PriorityBadge({ priority }: { priority: string }) {
  const colors: Record<string, string> = {
    low: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
    medium: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
    high: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300',
    critical: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors[priority] ?? colors.medium}`}>
      {priority}
    </span>
  );
}

function TypeIcon({ type }: { type: string }) {
  const icons: Record<string, string> = {
    assignment: '\u{1F4DD}',
    exam: '\u{1F4D6}',
    lab: '\u{1F9EA}',
    final: '\u{1F3AF}',
    project: '\u{1F4BC}',
    reading: '\u{1F4D6}',
    other: '\u{1F4CC}',
  };
  return <span className="text-base">{icons[type] ?? icons.other}</span>;
}

function isOverdue(dueDate: string): boolean {
  return new Date(dueDate) < new Date(new Date().toDateString());
}

function daysUntil(dueDate: string): number {
  const now = new Date(new Date().toDateString());
  const due = new Date(dueDate);
  return Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export default function DeadlineList({ courseId }: { courseId: number }) {
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showIcsImport, setShowIcsImport] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [type, setType] = useState('assignment');
  const [priority, setPriority] = useState('medium');
  const [submitting, setSubmitting] = useState(false);

  // ICS import state
  const [icsContent, setIcsContent] = useState('');
  const icsFileRef = useRef<HTMLInputElement>(null);

  const fetchDeadlines = useCallback(async () => {
    try {
      const res = await fetch(`/api/courses/${courseId}/deadlines`);
      const json = await res.json();
      if (json.success) setDeadlines(json.data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchDeadlines();
  }, [fetchDeadlines]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/courses/${courseId}/deadlines`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), due_date: dueDate, type, priority }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setTitle('');
      setDueDate('');
      setShowForm(false);
      fetchDeadlines();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add deadline');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (deadlineId: number) => {
    try {
      const res = await fetch(`/api/deadlines/${deadlineId}`, { method: 'PATCH' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      fetchDeadlines();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Toggle failed');
    }
  };

  const handleDelete = async (deadlineId: number) => {
    try {
      const res = await fetch(`/api/deadlines/${deadlineId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      fetchDeadlines();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleIcsFileLoad = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setIcsContent(ev.target?.result as string ?? '');
    };
    reader.readAsText(file);
  };

  const handleIcsImport = async () => {
    if (!icsContent.trim()) return;
    setError('');
    try {
      const res = await fetch('/api/deadlines/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ course_id: courseId, ics_content: icsContent }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setIcsContent('');
      setShowIcsImport(false);
      fetchDeadlines();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    }
  };

  if (loading) return <p className="text-sm text-[var(--muted-fg)]">Loading deadlines...</p>;

  const overdue = deadlines.filter((d) => !d.completed && isOverdue(d.due_date));
  const upcoming = deadlines.filter((d) => !d.completed && !isOverdue(d.due_date));
  const completed = deadlines.filter((d) => d.completed);

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => { setShowForm(!showForm); setShowIcsImport(false); }}
          className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] hover:opacity-90"
        >
          {showForm ? 'Cancel' : '+ Add Deadline'}
        </button>
        <button
          onClick={() => { setShowIcsImport(!showIcsImport); setShowForm(false); }}
          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--muted)]"
        >
          {showIcsImport ? 'Cancel' : 'Import .ics'}
        </button>
      </div>

      {/* Add form */}
      {showForm && (
        <form onSubmit={handleAdd} className="space-y-2 rounded-lg border border-[var(--border)] p-4">
          <input
            type="text"
            placeholder="Deadline title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            required
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              required
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 py-2 text-sm outline-none"
            >
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 py-2 text-sm outline-none"
            >
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? 'Adding...' : 'Add'}
          </button>
        </form>
      )}

      {/* ICS import */}
      {showIcsImport && (
        <div className="space-y-2 rounded-lg border border-[var(--border)] p-4">
          <div className="flex gap-2">
            <input
              ref={icsFileRef}
              type="file"
              accept=".ics,.ical"
              onChange={handleIcsFileLoad}
              className="text-sm"
            />
          </div>
          {icsContent && (
            <>
              <p className="text-xs text-[var(--muted-fg)]">{icsContent.length} characters loaded</p>
              <button
                onClick={handleIcsImport}
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90"
              >
                Import Events
              </button>
            </>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-lg bg-[var(--destructive)]/10 px-4 py-2 text-sm text-[var(--destructive)]">
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-2 font-bold">&times;</button>
        </div>
      )}

      {deadlines.length === 0 ? (
        <p className="text-center text-sm text-[var(--muted-fg)] py-8">
          No deadlines yet. Add one manually or import an .ics file.
        </p>
      ) : (
        <>
          {/* Overdue */}
          {overdue.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-[var(--destructive)] mb-2">
                Overdue ({overdue.length})
              </h3>
              <div className="space-y-1">
                {overdue.map((d) => (
                  <DeadlineRow key={d.id} deadline={d} onToggle={handleToggle} onDelete={handleDelete} />
                ))}
              </div>
            </div>
          )}

          {/* Upcoming */}
          {upcoming.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Upcoming ({upcoming.length})</h3>
              <div className="space-y-1">
                {upcoming.map((d) => (
                  <DeadlineRow key={d.id} deadline={d} onToggle={handleToggle} onDelete={handleDelete} />
                ))}
              </div>
            </div>
          )}

          {/* Completed */}
          {completed.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-[var(--muted-fg)] mb-2">
                Completed ({completed.length})
              </h3>
              <div className="space-y-1">
                {completed.map((d) => (
                  <DeadlineRow key={d.id} deadline={d} onToggle={handleToggle} onDelete={handleDelete} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function DeadlineRow({
  deadline,
  onToggle,
  onDelete,
}: {
  deadline: Deadline;
  onToggle: (id: number) => void;
  onDelete: (id: number) => void;
}) {
  const days = daysUntil(deadline.due_date);
  const overdue = !deadline.completed && isOverdue(deadline.due_date);

  return (
    <div className={`flex items-center gap-3 rounded-lg border bg-[var(--card)] px-4 py-2.5 ${
      overdue ? 'border-red-300 dark:border-red-800' : 'border-[var(--border)]'
    }`}>
      <input
        type="checkbox"
        checked={!!deadline.completed}
        onChange={() => onToggle(deadline.id)}
        className="h-4 w-4 rounded border-[var(--border)] accent-[var(--accent)]"
      />
      <TypeIcon type={deadline.type} />
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium truncate ${deadline.completed ? 'line-through text-[var(--muted-fg)]' : ''}`}>
          {deadline.title}
        </p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className={`text-xs ${overdue ? 'text-[var(--destructive)] font-medium' : 'text-[var(--muted-fg)]'}`}>
            {overdue
              ? `${Math.abs(days)} day${Math.abs(days) !== 1 ? 's' : ''} overdue`
              : days === 0
              ? 'Due today'
              : days === 1
              ? 'Due tomorrow'
              : `${days} days`}
          </span>
          <PriorityBadge priority={deadline.priority} />
          {deadline.source === 'ical' && (
            <span className="text-xs text-[var(--muted-fg)]">imported</span>
          )}
          {deadline.source === 'syllabus' && (
            <span className="text-xs text-[var(--muted-fg)]">syllabus</span>
          )}
        </div>
      </div>
      <button
        onClick={() => onDelete(deadline.id)}
        className="rounded-md px-2 py-1 text-xs text-[var(--destructive)] hover:bg-red-50 dark:hover:bg-red-950 flex-shrink-0"
      >
        Delete
      </button>
    </div>
  );
}
