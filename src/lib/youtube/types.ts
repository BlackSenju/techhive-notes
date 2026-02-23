// ── YouTube API types ──

export interface PlaylistVideo {
  videoId: string;
  title: string;
  position: number;
  thumbnailUrl: string | null;
}

export interface PlaylistImportResult {
  videos: PlaylistVideo[];
  totalVideos: number;
  playlistTitle: string | null;
}

export interface TranscriptResult {
  text: string;
  segments: TranscriptSegment[];
}

export interface TranscriptSegment {
  start: number; // seconds
  duration: number;
  text: string;
}

export interface VideoImportStatus {
  resourceId: number;
  videoId: string;
  title: string;
  transcriptStatus: 'ready' | 'not_fetched' | 'failed';
}
