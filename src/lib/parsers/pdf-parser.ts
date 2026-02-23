// ── PDF text extraction via pdf-parse ──
// Uses dynamic import for ESM compatibility in Workers runtime

export async function extractPdfText(buffer: Buffer): Promise<string> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mod: any = await import('pdf-parse');
    const pdfParse = (typeof mod.default === 'function' ? mod.default : mod) as (buf: Buffer) => Promise<{ text: string }>;
    const data = await pdfParse(buffer);
    return (data.text || '').trim();
  } catch {
    // Fallback: try reading as raw text
    return buffer.toString('utf-8').trim();
  }
}
