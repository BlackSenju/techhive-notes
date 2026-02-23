// ── Text extraction for TXT/MD files ──

export function extractTextContent(buffer: Buffer): string {
  return buffer.toString('utf-8').trim();
}
