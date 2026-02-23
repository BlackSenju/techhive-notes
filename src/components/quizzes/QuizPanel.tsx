'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Quiz, QuizQuestion } from '@/lib/types';
import { QUIZ_TYPES } from '@/lib/constants';

function QuizTypeLabel({ type }: { type: string }) {
  const labels: Record<string, string> = {
    multiple_choice: 'Multiple Choice',
    short_answer: 'Short Answer',
    essay: 'Essay',
    problem_set: 'Problem Set',
  };
  return (
    <span className="rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300 px-2 py-0.5 text-xs font-medium">
      {labels[type] ?? type}
    </span>
  );
}

export default function QuizPanel({ courseId }: { courseId: number }) {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [selectedType, setSelectedType] = useState('multiple_choice');
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState<{ score: number; total: number } | null>(null);

  const fetchQuizzes = useCallback(async () => {
    try {
      const res = await fetch(`/api/courses/${courseId}/quizzes`);
      const json = await res.json();
      if (json.success) setQuizzes(json.data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchQuizzes();
  }, [fetchQuizzes]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await fetch(`/api/courses/${courseId}/quizzes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quiz_type: selectedType }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      fetchQuizzes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const startQuiz = (quiz: Quiz) => {
    const questions: QuizQuestion[] = JSON.parse(quiz.questions_json);
    setActiveQuiz(quiz);
    setAnswers(new Array(questions.length).fill(''));
    setSubmitted(false);
    setScore(null);
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    setError('');
    try {
      const res = await fetch(`/api/quizzes/${activeQuiz.id}/attempts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setScore({ score: json.data.score, total: json.data.totalQuestions });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    }
  };

  const handleDelete = async (quizId: number) => {
    if (!confirm('Delete this quiz and all attempts?')) return;
    try {
      const res = await fetch(`/api/quizzes/${quizId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      if (activeQuiz?.id === quizId) setActiveQuiz(null);
      fetchQuizzes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  if (loading) return <p className="text-sm text-[var(--muted-fg)]">Loading quizzes...</p>;

  // Taking a quiz
  if (activeQuiz) {
    const questions: QuizQuestion[] = JSON.parse(activeQuiz.questions_json);

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">{activeQuiz.title}</h3>
          <button
            onClick={() => setActiveQuiz(null)}
            className="rounded-lg px-3 py-1.5 text-xs hover:bg-[var(--muted)]"
          >
            Back to list
          </button>
        </div>

        {score && (
          <div className={`rounded-lg p-4 text-center ${
            score.score >= score.total * 0.8
              ? 'bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800'
              : score.score >= score.total * 0.5
              ? 'bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800'
              : 'bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800'
          }`}>
            <p className="text-2xl font-bold">{score.score}/{score.total}</p>
            <p className="text-sm text-[var(--muted-fg)]">
              {score.score === score.total ? 'Perfect!' : `${score.total - score.score} mistake${score.total - score.score > 1 ? 's' : ''} logged to your mistake bank.`}
            </p>
          </div>
        )}

        {questions.map((q, i) => (
          <div key={i} className="rounded-lg border border-[var(--border)] p-4">
            <p className="text-sm font-medium mb-3">
              {i + 1}. {q.question}
            </p>
            {q.options ? (
              <div className="space-y-2">
                {q.options.map((opt, oi) => {
                  const letter = opt.split(')')[0].trim();
                  const isSelected = answers[i] === letter;
                  const isCorrect = submitted && letter === q.correct_answer;
                  const isWrong = submitted && isSelected && letter !== q.correct_answer;
                  return (
                    <button
                      key={oi}
                      onClick={() => {
                        if (submitted) return;
                        const updated = [...answers];
                        updated[i] = letter;
                        setAnswers(updated);
                      }}
                      disabled={submitted}
                      className={`w-full text-left rounded-lg px-3 py-2 text-sm border transition-colors ${
                        isCorrect
                          ? 'border-green-400 bg-green-50 dark:bg-green-950'
                          : isWrong
                          ? 'border-red-400 bg-red-50 dark:bg-red-950'
                          : isSelected
                          ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                          : 'border-[var(--border)] hover:border-[var(--accent)]/50'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            ) : (
              <textarea
                value={answers[i]}
                onChange={(e) => {
                  const updated = [...answers];
                  updated[i] = e.target.value;
                  setAnswers(updated);
                }}
                disabled={submitted}
                placeholder="Type your answer..."
                rows={3}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)] resize-y"
              />
            )}
            {submitted && q.explanation && (
              <p className="mt-2 text-xs text-[var(--muted-fg)] italic">
                {q.explanation}
              </p>
            )}
          </div>
        ))}

        {!submitted && (
          <button
            onClick={handleSubmitQuiz}
            className="w-full rounded-lg bg-[var(--accent)] px-4 py-3 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90"
          >
            Submit Quiz
          </button>
        )}
      </div>
    );
  }

  // Quiz list
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none"
        >
          {QUIZ_TYPES.map((t) => (
            <option key={t} value={t}>
              {t.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
            </option>
          ))}
        </select>
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50"
        >
          {generating ? 'Generating...' : 'Generate Quiz'}
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg bg-[var(--destructive)]/10 px-4 py-2 text-sm text-[var(--destructive)]">
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-2 font-bold">&times;</button>
        </div>
      )}

      {quizzes.length === 0 ? (
        <p className="text-center text-sm text-[var(--muted-fg)] py-8">
          No quizzes yet. Upload materials, then generate a quiz.
        </p>
      ) : (
        <div className="space-y-2">
          {quizzes.map((quiz) => {
            const questions: QuizQuestion[] = JSON.parse(quiz.questions_json);
            return (
              <div
                key={quiz.id}
                className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{quiz.title}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <QuizTypeLabel type={quiz.quiz_type} />
                    <span className="text-xs text-[var(--muted-fg)]">
                      {questions.length} questions
                    </span>
                  </div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button
                    onClick={() => startQuiz(quiz)}
                    className="rounded-md px-3 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)]/10"
                  >
                    Take Quiz
                  </button>
                  <button
                    onClick={() => handleDelete(quiz.id)}
                    className="rounded-md px-2 py-1 text-xs text-[var(--destructive)] hover:bg-red-50 dark:hover:bg-red-950"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
