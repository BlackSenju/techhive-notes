import { groundedGeneration, type SourceMaterial } from './grounded-generation';
import { extractCitations } from './grounded-generation';
import { FLASHCARD_PROMPT } from './prompts';
import type { Citation } from '@/lib/types';

export interface GeneratedFlashcard {
  front: string;
  back: string;
  difficulty: 'easy' | 'medium' | 'hard';
  sources: number[];
  citations: Citation[];
}

/**
 * Generate flashcards from source materials.
 * Parses the JSON array response from the AI model.
 */
export async function generateFlashcards(
  sources: SourceMaterial[],
): Promise<{ flashcards: GeneratedFlashcard[]; rawContent: string }> {
  const result = await groundedGeneration(sources, FLASHCARD_PROMPT);

  // Extract JSON array from the response (may be wrapped in markdown code blocks)
  const jsonStr = result.content
    .replace(/```json\s*/g, '')
    .replace(/```\s*/g, '')
    .trim();

  let parsed: Array<{
    front: string;
    back: string;
    difficulty?: string;
    sources?: number[];
  }>;

  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    // Try extracting JSON array from within the response
    const match = jsonStr.match(/\[[\s\S]*\]/);
    if (match) {
      parsed = JSON.parse(match[0]);
    } else {
      throw new Error('AI response did not contain valid JSON flashcards');
    }
  }

  if (!Array.isArray(parsed)) {
    throw new Error('AI response was not an array of flashcards');
  }

  const flashcards: GeneratedFlashcard[] = parsed.map((card) => {
    const sourceNums = card.sources ?? [];
    // Build citations from referenced sources
    const citations: Citation[] = sourceNums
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

    return {
      front: card.front ?? '',
      back: card.back ?? '',
      difficulty: (['easy', 'medium', 'hard'].includes(card.difficulty ?? '')
        ? card.difficulty as 'easy' | 'medium' | 'hard'
        : 'medium'),
      sources: sourceNums,
      citations,
    };
  });

  return { flashcards, rawContent: result.content };
}
