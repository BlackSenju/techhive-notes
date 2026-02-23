/**
 * YouTube Transcript Fetcher — attempts to auto-fetch video transcripts.
 *
 * Uses YouTube's timed text XML endpoint to fetch captions.
 * Falls back gracefully — never blocks the import flow.
 *
 * Strategy:
 * 1. Fetch the video page to find caption track URLs
 * 2. Request the timed text in English
 * 3. Parse XML into plain text
 */

import type { TranscriptResult, TranscriptSegment } from './types';

/**
 * Attempt to fetch a YouTube video's transcript.
 * Returns null if transcript is unavailable (private, no captions, rate-limited).
 */
export async function fetchTranscript(videoId: string): Promise<TranscriptResult | null> {
  try {
    // Step 1: Fetch the watch page to extract caption track info
    const watchRes = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; StudyBot/1.0)',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (!watchRes.ok) return null;

    const html = await watchRes.text();

    // Extract captionTracks from ytInitialPlayerResponse
    const captionMatch = html.match(/"captionTracks":\s*(\[.*?\])/);
    if (!captionMatch) return null;

    let captionTracks: Array<{ baseUrl: string; languageCode: string; name?: { simpleText?: string } }>;
    try {
      captionTracks = JSON.parse(captionMatch[1]);
    } catch {
      return null;
    }

    if (!captionTracks || captionTracks.length === 0) return null;

    // Prefer English, fall back to first available
    const englishTrack = captionTracks.find((t) => t.languageCode === 'en')
      ?? captionTracks.find((t) => t.languageCode.startsWith('en'))
      ?? captionTracks[0];

    if (!englishTrack?.baseUrl) return null;

    // Step 2: Fetch the timed text XML
    // Add fmt=json3 for JSON format
    const captionUrl = englishTrack.baseUrl + '&fmt=json3';
    const captionRes = await fetch(captionUrl);

    if (!captionRes.ok) {
      if (captionRes.status === 429) {
        throw new RateLimitError('YouTube rate limit hit');
      }
      return null;
    }

    const captionData = await captionRes.json() as {
      events?: Array<{
        tStartMs?: number;
        dDurationMs?: number;
        segs?: Array<{ utf8?: string }>;
      }>;
    };

    if (!captionData.events) return null;

    // Step 3: Parse into segments and plain text
    const segments: TranscriptSegment[] = [];
    const textParts: string[] = [];

    for (const event of captionData.events) {
      if (!event.segs) continue;
      const segText = event.segs
        .map((s) => s.utf8 ?? '')
        .join('')
        .replace(/\n/g, ' ')
        .trim();

      if (!segText) continue;

      segments.push({
        start: (event.tStartMs ?? 0) / 1000,
        duration: (event.dDurationMs ?? 0) / 1000,
        text: segText,
      });
      textParts.push(segText);
    }

    if (textParts.length === 0) return null;

    return {
      text: textParts.join(' '),
      segments,
    };
  } catch (err) {
    if (err instanceof RateLimitError) throw err;
    // Any other error = transcript unavailable
    return null;
  }
}

/**
 * Custom error for YouTube rate limiting.
 * Callers should stop further transcript fetches when this is thrown.
 */
export class RateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RateLimitError';
  }
}
