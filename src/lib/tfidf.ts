/**
 * TF-IDF retrieval engine for "Ask My Materials" RAG.
 * Zero dependencies — pure TypeScript.
 */

interface ChunkResult {
  chunk: string;
  sourceId: number;
  sourceType: 'file' | 'resource';
  sourceName: string;
  score: number;
}

/**
 * Tokenize text into lowercase terms, removing stopwords and short terms.
 */
function tokenize(text: string): string[] {
  const stopwords = new Set([
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
    'should', 'may', 'might', 'shall', 'can', 'to', 'of', 'in', 'for',
    'on', 'with', 'at', 'by', 'from', 'as', 'into', 'through', 'during',
    'before', 'after', 'above', 'below', 'between', 'out', 'off', 'over',
    'under', 'again', 'further', 'then', 'once', 'here', 'there', 'when',
    'where', 'why', 'how', 'all', 'each', 'every', 'both', 'few', 'more',
    'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own',
    'same', 'so', 'than', 'too', 'very', 'just', 'because', 'but', 'and',
    'or', 'if', 'while', 'about', 'up', 'which', 'that', 'this', 'it',
    'its', 'they', 'them', 'their', 'we', 'our', 'you', 'your', 'he',
    'him', 'his', 'she', 'her', 'what', 'also', 'i', 'me', 'my',
  ]);

  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !stopwords.has(t));
}

/**
 * Split text into overlapping chunks of approximately `chunkSize` characters.
 */
function chunkText(text: string, chunkSize = 500, overlap = 100): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    const chunk = text.slice(start, end).trim();
    if (chunk.length > 50) {
      chunks.push(chunk);
    }
    start += chunkSize - overlap;
  }

  return chunks;
}

/**
 * Compute TF (term frequency) for a document.
 */
function computeTf(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const token of tokens) {
    tf.set(token, (tf.get(token) ?? 0) + 1);
  }
  // Normalize by document length
  const len = tokens.length;
  for (const [term, count] of tf) {
    tf.set(term, count / len);
  }
  return tf;
}

/**
 * Compute IDF (inverse document frequency) across all documents.
 */
function computeIdf(documents: string[][]): Map<string, number> {
  const idf = new Map<string, number>();
  const N = documents.length;

  // Count how many documents contain each term
  const docFreq = new Map<string, number>();
  for (const tokens of documents) {
    const unique = new Set(tokens);
    for (const token of unique) {
      docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
    }
  }

  for (const [term, df] of docFreq) {
    idf.set(term, Math.log((N + 1) / (df + 1)) + 1);
  }

  return idf;
}

/**
 * Compute cosine similarity between two TF-IDF vectors.
 */
function cosineSimilarity(
  vecA: Map<string, number>,
  vecB: Map<string, number>,
): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const [term, val] of vecA) {
    normA += val * val;
    const bVal = vecB.get(term);
    if (bVal !== undefined) {
      dot += val * bVal;
    }
  }

  for (const [, val] of vecB) {
    normB += val * val;
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface SourceDocument {
  id: number;
  type: 'file' | 'resource';
  name: string;
  content: string;
}

/**
 * Retrieve the top-K chunks most relevant to the query using TF-IDF.
 * Returns empty array if max similarity < threshold (0.1).
 */
export function tfidfRetrieve(
  query: string,
  sources: SourceDocument[],
  topK = 10,
  threshold = 0.05,
): ChunkResult[] {
  // Build chunks from all sources
  const allChunks: Array<{
    chunk: string;
    tokens: string[];
    sourceId: number;
    sourceType: 'file' | 'resource';
    sourceName: string;
  }> = [];

  for (const source of sources) {
    const chunks = chunkText(source.content);
    for (const chunk of chunks) {
      allChunks.push({
        chunk,
        tokens: tokenize(chunk),
        sourceId: source.id,
        sourceType: source.type,
        sourceName: source.name,
      });
    }
  }

  if (allChunks.length === 0) return [];

  // Tokenize query
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return [];

  // Compute IDF across all chunks + query
  const allDocTokens = [...allChunks.map((c) => c.tokens), queryTokens];
  const idf = computeIdf(allDocTokens);

  // Build TF-IDF vector for query
  const queryTf = computeTf(queryTokens);
  const queryVec = new Map<string, number>();
  for (const [term, tf] of queryTf) {
    queryVec.set(term, tf * (idf.get(term) ?? 0));
  }

  // Score each chunk
  const scored: ChunkResult[] = allChunks.map((c) => {
    const chunkTf = computeTf(c.tokens);
    const chunkVec = new Map<string, number>();
    for (const [term, tf] of chunkTf) {
      chunkVec.set(term, tf * (idf.get(term) ?? 0));
    }
    return {
      chunk: c.chunk,
      sourceId: c.sourceId,
      sourceType: c.sourceType,
      sourceName: c.sourceName,
      score: cosineSimilarity(queryVec, chunkVec),
    };
  });

  // Sort by score descending, filter by threshold
  return scored
    .filter((r) => r.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
