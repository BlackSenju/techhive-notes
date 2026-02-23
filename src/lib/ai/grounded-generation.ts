import { chatCompletion } from './openai-client';
import { GROUNDING_SYSTEM } from './prompts';
import { MAX_SOURCE_CHARS } from '@/lib/constants';
import type { Citation } from '@/lib/types';

export interface SourceMaterial {
  id: number;
  type: 'file' | 'resource';
  name: string;
  content: string;
}

export interface GroundedResult {
  content: string;
  citations: Citation[];
  sourcesUsed: number[];
}

/**
 * Builds a numbered source context block for the AI prompt.
 * Truncates each source to fit within the context window.
 */
export function buildSourceContext(sources: SourceMaterial[]): string {
  if (sources.length === 0) return '';

  const perSourceLimit = Math.floor(MAX_SOURCE_CHARS / sources.length);
  const blocks = sources.map((src, idx) => {
    const truncated = src.content.length > perSourceLimit
      ? src.content.slice(0, perSourceLimit) + '\n[... truncated]'
      : src.content;
    return `[Source ${idx + 1}: ${src.name}]\n${truncated}`;
  });

  return '=== SOURCE MATERIALS ===\n' + blocks.join('\n\n') + '\n=== END SOURCES ===';
}

/**
 * Extracts [Source N] citations from AI response and maps them to actual sources.
 */
export function extractCitations(
  content: string,
  sources: SourceMaterial[],
): Citation[] {
  const citations: Citation[] = [];
  const regex = /\[Source (\d+)\]/g;
  const seen = new Set<number>();
  let match;

  while ((match = regex.exec(content)) !== null) {
    const idx = parseInt(match[1], 10) - 1; // 0-indexed
    if (idx >= 0 && idx < sources.length && !seen.has(idx)) {
      seen.add(idx);
      const src = sources[idx];
      // Extract a snippet (first 200 chars of the source)
      const snippet = src.content.slice(0, 200).trim();
      citations.push({
        snippet,
        source_type: src.type,
        source_id: src.id,
        source_name: src.name,
      });
    }
  }

  return citations;
}

/**
 * Core grounded generation: sends source materials + task prompt to AI,
 * extracts citations, returns structured result.
 */
export async function groundedGeneration(
  sources: SourceMaterial[],
  taskPrompt: string,
): Promise<GroundedResult> {
  if (sources.length === 0) {
    return {
      content: 'No source materials provided. Upload files or add resources first.',
      citations: [],
      sourcesUsed: [],
    };
  }

  const sourceContext = buildSourceContext(sources);
  const userPrompt = `${sourceContext}\n\n${taskPrompt}`;

  const content = await chatCompletion({
    systemPrompt: GROUNDING_SYSTEM,
    userPrompt,
  });

  const citations = extractCitations(content, sources);
  const sourcesUsed = [...new Set(citations.map((c) => c.source_id))];

  return { content, citations, sourcesUsed };
}
