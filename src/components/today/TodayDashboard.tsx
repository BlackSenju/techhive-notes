'use client';

import { useState, useEffect, useCallback } from 'react';

interface TodayAction {
  type: string;
  priority: number;
  title: string;
  description: string;
  courseId?: number;
  courseName?: string;
}

interface StudyStats {
  totalCourses: number;
  totalFiles: number;
  totalNotes: number;
  totalFlashcards: number;
  totalQuizzes: number;
  totalMistakes: number;
  mistakesDue: number;
  upcomingDeadlines: number;
  overdueDeadlines: number;
}

// ── Pomodoro Timer ──
function PomodoroTimer() {
  const [minutes, setMinutes] = useState(25);
  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [mode, setMode] = useState<'work' | 'break' | 'longBreak'>('work');
  const [sessionsCompleted, setSessionsCompleted] = useState(0);

  const durations = { work: 25, break: 5, longBreak: 15 };

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      if (seconds === 0) {
        if (minutes === 0) {
          // Timer finished
          setIsRunning(false);
          if (mode === 'work') {
            const newSessions = sessionsCompleted + 1;
            setSessionsCompleted(newSessions);
            // Every 4 sessions, take a long break
            const nextMode = newSessions % 4 === 0 ? 'longBreak' : 'break';
            setMode(nextMode);
            setMinutes(durations[nextMode]);
          } else {
            setMode('work');
            setMinutes(durations.work);
          }
          setSeconds(0);
          return;
        }
        setMinutes(minutes - 1);
        setSeconds(59);
      } else {
        setSeconds(seconds - 1);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, minutes, seconds, mode, sessionsCompleted, durations]);

  const reset = () => {
    setIsRunning(false);
    setMinutes(durations[mode]);
    setSeconds(0);
  };

  const modeLabels = { work: 'Focus', break: 'Break', longBreak: 'Long Break' };
  const modeColors = {
    work: 'text-[var(--accent)]',
    break: 'text-green-500',
    longBreak: 'text-purple-500',
  };

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 text-center">
      <p className={`text-xs font-semibold uppercase tracking-wide ${modeColors[mode]} mb-2`}>
        {modeLabels[mode]}
      </p>
      <p className="text-5xl font-mono font-bold tabular-nums">
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </p>
      <div className="flex justify-center gap-3 mt-4">
        <button
          onClick={() => setIsRunning(!isRunning)}
          className="rounded-lg bg-[var(--accent)] px-6 py-2 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90"
        >
          {isRunning ? 'Pause' : 'Start'}
        </button>
        <button
          onClick={reset}
          className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm hover:bg-[var(--muted)]"
        >
          Reset
        </button>
      </div>
      <p className="text-xs text-[var(--muted-fg)] mt-3">
        Sessions completed: {sessionsCompleted}
      </p>
    </div>
  );
}

// ── Main Dashboard ──
export default function TodayDashboard({
  onNavigateCourse,
}: {
  onNavigateCourse?: (courseId: number) => void;
}) {
  const [actions, setActions] = useState<TodayAction[]>([]);
  const [stats, setStats] = useState<StudyStats | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchToday = useCallback(async () => {
    try {
      const res = await fetch('/api/today');
      const json = await res.json();
      if (json.success) {
        setActions(json.data.actions);
        setStats(json.data.stats);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchToday();
  }, [fetchToday]);

  if (loading) return <p className="text-sm text-[var(--muted-fg)]">Loading today...</p>;

  const actionIcons: Record<string, string> = {
    overdue: '\u{1F6A8}',
    deadline_soon: '\u{23F0}',
    unprocessed_file: '\u{1F4C4}',
    mistake_review: '\u{1F9E0}',
    low_coverage: '\u{1F4CA}',
  };

  const actionColors: Record<string, string> = {
    overdue: 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30',
    deadline_soon: 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30',
    unprocessed_file: 'border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30',
    mistake_review: 'border-purple-300 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/30',
    low_coverage: 'border-gray-300 dark:border-gray-700',
  };

  return (
    <div className="space-y-6">
      {/* Stats grid */}
      {stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Courses', value: stats.totalCourses },
            { label: 'Files', value: stats.totalFiles },
            { label: 'Notes', value: stats.totalNotes },
            { label: 'Flashcards', value: stats.totalFlashcards },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-3 text-center">
              <p className="text-xl font-bold">{s.value}</p>
              <p className="text-xs text-[var(--muted-fg)]">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Actions */}
        <div>
          <h3 className="text-sm font-semibold mb-3">
            Today&apos;s Actions ({actions.length})
          </h3>
          {actions.length === 0 ? (
            <div className="rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/30 p-6 text-center">
              <span className="text-3xl">&#x2705;</span>
              <p className="text-sm font-medium mt-2">All caught up!</p>
              <p className="text-xs text-[var(--muted-fg)]">No urgent study actions right now.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {actions.slice(0, 5).map((action, i) => (
                <button
                  key={i}
                  onClick={() => action.courseId && onNavigateCourse?.(action.courseId)}
                  className={`w-full text-left rounded-lg border px-4 py-3 transition-opacity hover:opacity-80 ${actionColors[action.type] ?? ''}`}
                >
                  <div className="flex items-start gap-3">
                    <span className="text-lg flex-shrink-0">{actionIcons[action.type] ?? '\u{1F4CC}'}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{action.title}</p>
                      <p className="text-xs text-[var(--muted-fg)]">{action.description}</p>
                    </div>
                  </div>
                </button>
              ))}
              {actions.length > 5 && (
                <p className="text-xs text-[var(--muted-fg)] text-center">
                  + {actions.length - 5} more actions
                </p>
              )}
            </div>
          )}
        </div>

        {/* Pomodoro */}
        <div>
          <h3 className="text-sm font-semibold mb-3">Focus Timer</h3>
          <PomodoroTimer />

          {/* Quick stats */}
          {stats && (stats.overdueDeadlines > 0 || stats.mistakesDue > 0) && (
            <div className="mt-4 space-y-2">
              {stats.overdueDeadlines > 0 && (
                <div className="rounded-lg bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                  {stats.overdueDeadlines} overdue deadline{stats.overdueDeadlines > 1 ? 's' : ''}
                </div>
              )}
              {stats.mistakesDue > 0 && (
                <div className="rounded-lg bg-purple-50 dark:bg-purple-950/30 px-3 py-2 text-xs text-purple-600 dark:text-purple-400">
                  {stats.mistakesDue} mistake{stats.mistakesDue > 1 ? 's' : ''} ready for review
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
