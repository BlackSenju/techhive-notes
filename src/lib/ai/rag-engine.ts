import { tfidfRetrieve, type SourceDocument } from '@/lib/tfidf';
import { groundedGeneration, type SourceMaterial, type GroundedResult } from './grounded-generation';
import { RAG_PROMPT } from './prompts';

/**
 * Ask My Materials: RAG pipeline using TF-IDF retrieval + grounded AI response.
 *
 * Flow:
 * 1. Chunk all course materials
 * 2. TF-IDF cosine similarity to find top 10 relevant chunks
 * 3. Pass top chunks as numbered source context to AI
 * 4. Return grounded answer with citations
 *
 * If max similarity < threshold → returns "not found" without calling AI.
 */
export async function askMaterials(
  question: string,
  sources: SourceDocument[],
): Promise<GroundedResult> {
  if (sources.length === 0) {
    return {
      content: 'No source materials available. Upload files or add resources first.',
      citations: [],
      sourcesUsed: [],
    };
  }

  // Retrieve relevant chunks via TF-IDF
  const results = tfidfRetrieve(question, sources, 10, 0.05);

  if (results.length === 0) {
    return {
      content: 'This information was not found in your materials.',
      citations: [],
      sourcesUsed: [],
    };
  }

  // De-duplicate sources and build source materials for grounded generation
  const sourceMap = new Map<string, SourceMaterial>();
  for (const r of results) {
    const key = `${r.sourceType}-${r.sourceId}`;
    const existing = sourceMap.get(key);
    if (existing) {
      // Append chunk to existing source content
      existing.content += '\n\n' + r.chunk;
    } else {
      sourceMap.set(key, {
        id: r.sourceId,
        type: r.sourceType,
        name: r.sourceName,
        content: r.chunk,
      });
    }
  }

  const groundingSources = [...sourceMap.values()];
  const taskPrompt = `${RAG_PROMPT}\n\nUser question: ${question}`;

  return groundedGeneration(groundingSources, taskPrompt);
}
