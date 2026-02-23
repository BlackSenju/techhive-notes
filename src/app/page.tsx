'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { CourseWithCounts } from '@/lib/types';
import { APP_NAME, APP_TAGLINE, COURSE_COLORS } from '@/lib/constants';
import FileList from '@/components/files/FileList';
import ResourceList from '@/components/resources/ResourceList';
import NoteList from '@/components/notes/NoteList';
import FlashcardViewer from '@/components/flashcards/FlashcardViewer';
import QuizPanel from '@/components/quizzes/QuizPanel';
import MistakeBank from '@/components/mistakes/MistakeBank';
import DeadlineList from '@/components/deadlines/DeadlineList';
import TodayDashboard from '@/components/today/TodayDashboard';
import AskPanel from '@/components/ask/AskPanel';
import SyllabusParser from '@/components/syllabus/SyllabusParser';

// ── Theme toggle ──
function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('cc-theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = stored ? stored === 'dark' : prefersDark;
    setDark(isDark);
    document.documentElement.classList.toggle('dark', isDark);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('cc-theme', next ? 'dark' : 'light');
  };

  return (
    <button
      onClick={toggle}
      className="rounded-lg p-2 hover:bg-[var(--muted)] transition-colors"
      aria-label="Toggle theme"
    >
      {dark ? '\u2600\uFE0F' : '\uD83C\uDF19'}
    </button>
  );
}

// ── User info type ──
interface AuthUser {
  id: number;
  email: string;
  displayName: string;
  tier: string;
}

// ── User menu ──
function UserMenu({ user, onLogout }: { user: AuthUser | null; onLogout: () => void }) {
  const [open, setOpen] = useState(false);

  if (!user) return null;

  const initial = (user.displayName || user.email)[0].toUpperCase();

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-[var(--muted)] transition-colors"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-bold text-[var(--accent-fg)]">
          {initial}
        </span>
        <span className="hidden sm:inline text-sm truncate max-w-[120px]">
          {user.displayName || user.email}
        </span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-1 w-56 rounded-lg border border-[var(--border)] bg-[var(--card)] shadow-lg">
            <div className="px-3 py-2 border-b border-[var(--border)]">
              <p className="text-sm font-medium truncate">{user.displayName || 'User'}</p>
              <p className="text-xs text-[var(--muted-fg)] truncate">{user.email}</p>
              <span className="mt-1 inline-block rounded-full bg-[var(--accent)]/10 px-2 py-0.5 text-xs font-medium text-[var(--accent)]">
                {user.tier.charAt(0).toUpperCase() + user.tier.slice(1)}
              </span>
            </div>
            <div className="p-1">
              <button
                onClick={() => { setOpen(false); onLogout(); }}
                className="w-full rounded-md px-3 py-2 text-left text-sm text-[var(--destructive)] hover:bg-[var(--muted)] transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── Course form ──
function CourseForm({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<string>(COURSE_COLORS[0].value);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), description: description.trim(), color }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setName('');
      setDescription('');
      setColor(COURSE_COLORS[0].value);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create course');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input
        type="text"
        placeholder="Course name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={200}
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
        required
      />
      <input
        type="text"
        placeholder="Description (optional)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
      />
      <div className="flex items-center gap-2">
        {COURSE_COLORS.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => setColor(c.value)}
            className="h-6 w-6 rounded-full border-2 transition-transform hover:scale-110"
            style={{
              backgroundColor: c.value,
              borderColor: color === c.value ? 'var(--foreground)' : 'transparent',
            }}
            title={c.name}
          />
        ))}
      </div>
      {error && <p className="text-sm text-[var(--destructive)]">{error}</p>}
      <button
        type="submit"
        disabled={loading || !name.trim()}
        className="w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50 transition-opacity"
      >
        {loading ? 'Creating...' : 'Create Course'}
      </button>
    </form>
  );
}

// ── Sidebar ──
function Sidebar({
  courses,
  selectedId,
  onSelect,
  onRefresh,
}: {
  courses: CourseWithCounts[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onRefresh: () => void;
}) {
  const [showForm, setShowForm] = useState(false);

  return (
    <aside className="flex h-full w-72 flex-col border-r border-[var(--border)] bg-[var(--sidebar)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
        <h2 className="text-sm font-semibold">My Courses</h2>
        <button
          onClick={() => setShowForm(!showForm)}
          className="rounded-md px-2 py-1 text-xs font-medium hover:bg-[var(--muted)] transition-colors"
        >
          {showForm ? 'Cancel' : '+ New'}
        </button>
      </div>

      {showForm && (
        <div className="border-b border-[var(--border)] p-4">
          <CourseForm onCreated={() => { setShowForm(false); onRefresh(); }} />
        </div>
      )}

      <nav className="flex-1 overflow-y-auto p-2">
        {courses.length === 0 ? (
          <p className="p-4 text-center text-sm text-[var(--muted-fg)]">
            No courses yet. Create your first one!
          </p>
        ) : (
          courses.map((course) => (
            <button
              key={course.id}
              onClick={() => onSelect(course.id)}
              className={`w-full rounded-lg px-3 py-2.5 text-left text-sm transition-colors mb-1 ${
                selectedId === course.id
                  ? 'bg-[var(--accent)]/10 font-medium'
                  : 'hover:bg-[var(--muted)]'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: course.color }}
                />
                <span className="truncate">{course.name}</span>
              </div>
              <div className="mt-1 flex gap-3 text-xs text-[var(--muted-fg)] pl-5">
                <span>{course.file_count} files</span>
                <span>{course.note_count} notes</span>
                {course.upcoming_deadlines > 0 && (
                  <span className="text-[var(--warning)]">
                    {course.upcoming_deadlines} due
                  </span>
                )}
              </div>
            </button>
          ))
        )}
      </nav>
    </aside>
  );
}

// ── Course Detail (placeholder tabs) ──
function CourseDetail({
  course,
  onDelete,
}: {
  course: CourseWithCounts;
  onDelete: () => void;
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'files', label: 'Files', count: course.file_count },
    { id: 'resources', label: 'Resources', count: course.resource_count },
    { id: 'notes', label: 'Notes', count: course.note_count },
    { id: 'flashcards', label: 'Flashcards', count: course.flashcard_count },
    { id: 'quizzes', label: 'Quizzes', count: course.quiz_count },
    { id: 'deadlines', label: 'Deadlines', count: course.deadline_count },
    { id: 'progress', label: 'Progress' },
  ];

  const handleDelete = async () => {
    try {
      const res = await fetch(`/api/courses/${course.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setConfirmDelete(false);
      onDelete();
    } catch {
      // Error handled silently for now
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
        <div className="flex items-center gap-3">
          <span
            className="h-4 w-4 rounded-full"
            style={{ backgroundColor: course.color }}
          />
          <div>
            <h1 className="text-lg font-semibold">{course.name}</h1>
            {course.description && (
              <p className="text-sm text-[var(--muted-fg)]">{course.description}</p>
            )}
          </div>
        </div>
        <div className="relative">
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--muted-fg)]">Delete? (24h restore)</span>
              <button
                onClick={handleDelete}
                className="rounded px-2 py-1 text-xs font-medium text-[var(--destructive)] hover:bg-red-50 dark:hover:bg-red-950"
              >
                Yes
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="rounded px-2 py-1 text-xs font-medium hover:bg-[var(--muted)]"
              >
                No
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="rounded-lg p-2 text-sm hover:bg-[var(--muted)] text-[var(--muted-fg)]"
              title="Delete course"
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[var(--border)] px-6 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap px-3 py-2.5 text-sm transition-colors border-b-2 ${
              activeTab === tab.id
                ? 'border-[var(--accent)] text-[var(--accent)] font-medium'
                : 'border-transparent text-[var(--muted-fg)] hover:text-[var(--foreground)]'
            }`}
          >
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span className="ml-1.5 rounded-full bg-[var(--muted)] px-1.5 py-0.5 text-xs">
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: 'Files', count: course.file_count },
                { label: 'Notes', count: course.note_count },
                { label: 'Flashcards', count: course.flashcard_count },
                { label: 'Deadlines', count: course.deadline_count },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 text-center"
                >
                  <p className="text-2xl font-bold">{stat.count}</p>
                  <p className="text-xs text-[var(--muted-fg)]">{stat.label}</p>
                </div>
              ))}
            </div>
            {course.upcoming_deadlines > 0 && (
              <div className="rounded-lg border border-[var(--warning)]/30 bg-[var(--warning)]/5 p-4">
                <p className="text-sm font-medium text-[var(--warning)]">
                  {course.upcoming_deadlines} deadline{course.upcoming_deadlines > 1 ? 's' : ''} coming up in the next 7 days
                </p>
              </div>
            )}
            <p className="text-sm text-[var(--muted-fg)]">
              Select a tab above to manage your course materials. Upload files, add resources, generate notes, create flashcards, and track your progress.
            </p>
            <div className="flex gap-2 mt-2">
              <a
                href={`/api/export/${course.id}?format=html`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--muted)] transition-colors"
              >
                Export Study Pack (HTML)
              </a>
              <a
                href={`/api/export/${course.id}?format=csv`}
                download
                className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--muted)] transition-colors"
              >
                Export Flashcards (CSV)
              </a>
            </div>
            {/* Syllabus Parser */}
            <div className="mt-6">
              <h3 className="text-sm font-semibold mb-3">Parse Syllabus</h3>
              <p className="text-xs text-[var(--muted-fg)] mb-2">
                Upload or paste your syllabus to auto-extract deadlines and topics with AI.
              </p>
              <SyllabusParser courseId={course.id} />
            </div>
          </div>
        )}

        {activeTab === 'files' && (
          <FileList
            courseId={course.id}
            onNotesGenerated={() => setActiveTab('notes')}
          />
        )}

        {activeTab === 'resources' && (
          <ResourceList courseId={course.id} />
        )}

        {activeTab === 'notes' && (
          <NoteList courseId={course.id} />
        )}

        {activeTab === 'flashcards' && (
          <FlashcardViewer courseId={course.id} />
        )}

        {activeTab === 'quizzes' && (
          <QuizPanel courseId={course.id} />
        )}

        {activeTab === 'deadlines' && (
          <DeadlineList courseId={course.id} />
        )}

        {activeTab === 'progress' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold mb-3">Ask My Materials</h3>
              <AskPanel courseId={course.id} />
            </div>
            <div>
              <h3 className="text-sm font-semibold mb-3">Mistake Bank</h3>
              <MistakeBank courseId={course.id} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main App ──
export default function HomePage() {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseWithCounts[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  // Fetch current user
  useEffect(() => {
    async function fetchUser() {
      try {
        const res = await fetch('/api/auth/me');
        const json = await res.json();
        if (json.success && json.data) {
          setUser(json.data);
        }
      } catch {
        // User not logged in or auth disabled
      }
    }
    fetchUser();
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
    } catch {
      // Force redirect even if logout API fails
      router.push('/login');
    }
  };

  const fetchCourses = useCallback(async () => {
    try {
      const res = await fetch('/api/courses');
      const json = await res.json();
      if (json.success) setCourses(json.data);
    } catch {
      // Silently handle network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ctrl+K or Cmd+K — focus Ask panel (go to Today view)
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const selectedCourse = courses.find((c) => c.id === selectedId) ?? null;

  const handleDelete = () => {
    setSelectedId(null);
    fetchCourses();
  };

  return (
    <div className="flex h-screen flex-col">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="rounded-lg p-1.5 hover:bg-[var(--muted)] sm:hidden"
            aria-label="Toggle sidebar"
          >
            &#x2630;
          </button>
          <button
            onClick={() => setSelectedId(null)}
            className="flex items-center gap-2 hover:opacity-80"
          >
            <span className="text-xl">&#x1F9ED;</span>
            <h1 className="text-base font-bold">{APP_NAME}</h1>
          </button>
          <span className="text-xs text-[var(--muted-fg)] hidden sm:inline">{APP_TAGLINE}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedId(null)}
            className="hidden sm:flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted-fg)] hover:bg-[var(--muted)]"
            title="Ctrl+K"
          >
            <span>&#x1F50D;</span> Ask <kbd className="rounded bg-[var(--muted)] px-1 text-[10px]">Ctrl+K</kbd>
          </button>
          <ThemeToggle />
          <UserMenu user={user} onLogout={handleLogout} />
        </div>
      </header>

      {/* Main */}
      <div className="flex flex-1 overflow-hidden">
        {loading ? (
          <div className="flex flex-1 items-center justify-center">
            <p className="text-sm text-[var(--muted-fg)]">Loading...</p>
          </div>
        ) : (
          <>
            <Sidebar
              courses={courses}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onRefresh={fetchCourses}
            />
            <main className="flex-1 overflow-hidden">
              {selectedCourse ? (
                <CourseDetail course={selectedCourse} onDelete={handleDelete} />
              ) : courses.length > 0 ? (
                <div className="h-full overflow-y-auto p-6 space-y-6">
                  <h2 className="text-lg font-semibold">Today</h2>
                  <TodayDashboard onNavigateCourse={(id) => setSelectedId(id)} />
                  <div>
                    <h3 className="text-sm font-semibold mb-3">Ask My Materials</h3>
                    <AskPanel />
                  </div>
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                  <span className="text-6xl">&#x1F4DA;</span>
                  <h2 className="text-lg font-semibold">Welcome to {APP_NAME}</h2>
                  <p className="max-w-md text-sm text-[var(--muted-fg)]">
                    Select a course from the sidebar to get started, or create a new one.
                    Upload files, add resources, and let AI help you study smarter.
                  </p>
                </div>
              )}
            </main>
          </>
        )}
      </div>
    </div>
  );
}
