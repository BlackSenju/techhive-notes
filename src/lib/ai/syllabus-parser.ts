/**
 * AI Syllabus Parser — extracts deadlines + topics from syllabus text.
 *
 * Uses GPT-4o-mini with JSON output format for structured extraction.
 * The syllabus text IS the source — no grounding context needed.
 */

import { chatCompletion } from './openai-client';
import { MAX_SOURCE_CHARS } from '@/lib/constants';

// ── Types ──

export interface ParsedDeadline {
  title: string;
  due_date: string; // YYYY-MM-DD
  type: 'assignment' | 'exam' | 'lab' | 'final' | 'project' | 'reading' | 'other';
  priority: 'low' | 'medium' | 'high' | 'critical';
}

export interface ParsedTopic {
  name: string;
  week_number: number | null;
  date_range_start: string | null; // YYYY-MM-DD
  date_range_end: string | null;   // YYYY-MM-DD
}

export interface SyllabusParseResult {
  course_name: string | null;
  topics: ParsedTopic[];
  deadlines: ParsedDeadline[];
  warnings: string[];
}

// ── Prompt ──

const SYLLABUS_SYSTEM_PROMPT = `You are a syllabus parser. Extract structured information from academic syllabi.

Return ONLY valid JSON with this exact schema:
{
  "course_name": "string or null",
  "topics": [
    {
      "name": "Topic/unit name",
      "week_number": 1,
      "date_range_start": "YYYY-MM-DD or null",
      "date_range_end": "YYYY-MM-DD or null"
    }
  ],
  "deadlines": [
    {
      "title": "Assignment/exam name",
      "due_date": "YYYY-MM-DD",
      "type": "assignment|exam|lab|final|project|reading|other",
      "priority": "low|medium|high|critical"
    }
  ]
}

RULES:
1. Extract ALL deadlines with dates: homework, exams, midterms, projects, labs, finals, papers, quizzes.
2. Extract ALL topics/units/modules from the schedule or outline section.
3. Map deadline types: homework/quiz → assignment, midterm → exam, paper/presentation → project, final exam → final.
4. Infer priority: finals/midterms → critical, exams → high, projects → high, assignments → medium, readings → low.
5. All dates MUST be in YYYY-MM-DD format. If only month/day given, infer year from context.
6. If a date cannot be determined, SKIP that deadline — do not guess.
7. Week numbers should start at 1.
8. Return an empty array if no items found — never fabricate data.
9. Do NOT include any text outside the JSON object.`;

// ── Parser ──

export async function parseSyllabus(syllabusText: string): Promise<SyllabusParseResult> {
  const warnings: string[] = [];

  // Truncate if too long
  let text = syllabusText;
  if (text.length > MAX_SOURCE_CHARS) {
    text = text.slice(0, MAX_SOURCE_CHARS);
    warnings.push(`Syllabus text truncated from ${syllabusText.length} to ${MAX_SOURCE_CHARS} characters.`);
  }

  if (text.trim().length < 50) {
    return { course_name: null, topics: [], deadlines: [], warnings: ['Syllabus text too short to parse.'] };
  }

  const response = await chatCompletion({
    systemPrompt: SYLLABUS_SYSTEM_PROMPT,
    userPrompt: `Parse this syllabus:\n\n${text}`,
    maxTokens: 4000,
    temperature: 0.1, // Lower temp for structured extraction
  });

  // Parse JSON from response (strip markdown fences if present)
  const jsonStr = response.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  let parsed: {
    course_name?: string | null;
    topics?: ParsedTopic[];
    deadlines?: ParsedDeadline[];
  };

  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    throw new Error('AI returned invalid JSON. Please try again.');
  }

  // Validate and sanitize deadlines
  const validTypes = new Set(['assignment', 'exam', 'lab', 'final', 'project', 'reading', 'other']);
  const validPriorities = new Set(['low', 'medium', 'high', 'critical']);
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

  const deadlines: ParsedDeadline[] = (parsed.deadlines ?? []).filter((d) => {
    if (!d.title || !d.due_date) return false;
    if (!dateRegex.test(d.due_date)) {
      warnings.push(`Skipped deadline "${d.title}" — invalid date format: ${d.due_date}`);
      return false;
    }
    return true;
  }).map((d) => ({
    title: d.title.trim(),
    due_date: d.due_date,
    type: validTypes.has(d.type) ? d.type : 'assignment',
    priority: validPriorities.has(d.priority) ? d.priority : 'medium',
  }));

  // Validate and sanitize topics
  const topics: ParsedTopic[] = (parsed.topics ?? []).filter((t) => {
    return t.name && t.name.trim().length > 0;
  }).map((t) => ({
    name: t.name.trim(),
    week_number: typeof t.week_number === 'number' ? t.week_number : null,
    date_range_start: t.date_range_start && dateRegex.test(t.date_range_start) ? t.date_range_start : null,
    date_range_end: t.date_range_end && dateRegex.test(t.date_range_end) ? t.date_range_end : null,
  }));

  return {
    course_name: parsed.course_name ?? null,
    topics,
    deadlines,
    warnings,
  };
}
