import { groundedGeneration, type SourceMaterial } from './grounded-generation';
import { QUIZ_PROMPTS } from './prompts';
import type { QuizType } from '@/lib/constants';
import type { Citation } from '@/lib/types';

export interface GeneratedQuizQuestion {
  question: string;
  options?: string[];
  correct_answer: string;
  explanation?: string;
  key_points?: string[];
  sources: number[];
}

/**
 * Generate quiz questions from source materials.
 * Parses the JSON array response.
 */
export async function generateQuiz(
  sources: SourceMaterial[],
  quizType: QuizType,
): Promise<{
  questions: GeneratedQuizQuestion[];
  citations: Citation[];
  rawContent: string;
}> {
  const prompt = QUIZ_PROMPTS[quizType];
  if (!prompt) {
    throw new Error(`Unknown quiz type: ${quizType}`);
  }

  const result = await groundedGeneration(sources, prompt);

  // Extract JSON array from response
  const jsonStr = result.content
    .replace(/```json\s*/g, '')
    .replace(/```\s*/g, '')
    .trim();

  let parsed: GeneratedQuizQuestion[];

  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    const match = jsonStr.match(/\[[\s\S]*\]/);
    if (match) {
      parsed = JSON.parse(match[0]);
    } else {
      throw new Error('AI response did not contain valid JSON quiz questions');
    }
  }

  if (!Array.isArray(parsed)) {
    throw new Error('AI response was not an array of quiz questions');
  }

  // Build citations from all referenced sources across questions
  const allSourceNums = new Set<number>();
  for (const q of parsed) {
    for (const n of q.sources ?? []) {
      allSourceNums.add(n);
    }
  }

  const citations: Citation[] = [...allSourceNums]
    .filter((n) => n >= 1 && n <= sources.length)
    .map((n) => {
      const src = sources[n - 1];
      return {
        snippet: src.content.slice(0, 200).trim(),
        source_type: src.type,
        source_id: src.id,
        source_name: src.name,
      };
    });

  return { questions: parsed, citations, rawContent: result.content };
}
