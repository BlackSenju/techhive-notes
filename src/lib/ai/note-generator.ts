import { groundedGeneration, type SourceMaterial, type GroundedResult } from './grounded-generation';
import { NOTE_PROMPTS } from './prompts';
import type { NoteType } from '@/lib/constants';

/**
 * Generate notes from source materials using grounded AI generation.
 * Returns structured content with citations.
 */
export async function generateNotes(
  sources: SourceMaterial[],
  noteType: NoteType,
): Promise<GroundedResult> {
  const prompt = NOTE_PROMPTS[noteType];
  if (!prompt) {
    throw new Error(`Unknown note type: ${noteType}`);
  }
  return groundedGeneration(sources, prompt);
}
