/**
 * YouTube Playlist Fetcher — uses YouTube Data API v3 to fetch playlist metadata.
 *
 * Fetches video IDs + titles from a playlist URL. Handles pagination up to 200 videos.
 * Does NOT fetch transcripts — that's handled separately for resilience.
 */

import type { PlaylistVideo, PlaylistImportResult } from './types';

const MAX_PLAYLIST_VIDEOS = 200;
const API_BASE = 'https://www.googleapis.com/youtube/v3';

/**
 * Extract playlist ID from various YouTube URL formats.
 */
export function extractPlaylistId(url: string): string | null {
  try {
    const parsed = new URL(url);
    // youtube.com/playlist?list=PLxxxxxx
    if (parsed.searchParams.has('list')) {
      return parsed.searchParams.get('list');
    }
    return null;
  } catch {
    // Try regex fallback for malformed URLs
    const match = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
    return match?.[1] ?? null;
  }
}

/**
 * Extract a single video ID from a YouTube URL.
 */
export function extractVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    // youtube.com/watch?v=xxxxx
    if (parsed.hostname.includes('youtube.com') && parsed.searchParams.has('v')) {
      return parsed.searchParams.get('v');
    }
    // youtu.be/xxxxx
    if (parsed.hostname === 'youtu.be') {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Fetch all videos from a YouTube playlist via Data API v3.
 * Pages through results up to MAX_PLAYLIST_VIDEOS.
 */
export async function fetchPlaylistVideos(
  playlistId: string,
  apiKey: string,
): Promise<PlaylistImportResult> {
  const videos: PlaylistVideo[] = [];
  let pageToken: string | undefined;
  let playlistTitle: string | null = null;

  // Optionally fetch playlist title
  try {
    const titleRes = await fetch(
      `${API_BASE}/playlists?part=snippet&id=${encodeURIComponent(playlistId)}&key=${apiKey}`,
    );
    if (titleRes.ok) {
      const titleData = await titleRes.json() as {
        items?: Array<{ snippet?: { title?: string } }>;
      };
      playlistTitle = titleData.items?.[0]?.snippet?.title ?? null;
    }
  } catch {
    // Non-fatal — playlist title is optional
  }

  // Page through playlist items
  while (videos.length < MAX_PLAYLIST_VIDEOS) {
    const params = new URLSearchParams({
      part: 'snippet',
      playlistId,
      maxResults: '50', // API max per page
      key: apiKey,
    });
    if (pageToken) params.set('pageToken', pageToken);

    const res = await fetch(`${API_BASE}/playlistItems?${params.toString()}`);

    if (!res.ok) {
      const errorBody = await res.text();
      if (res.status === 404) {
        throw new Error('Playlist not found. Check the URL and ensure it is public or unlisted.');
      }
      if (res.status === 403) {
        throw new Error('YouTube API quota exceeded or API key invalid. Try again later.');
      }
      throw new Error(`YouTube API error (${res.status}): ${errorBody.slice(0, 200)}`);
    }

    const data = await res.json() as {
      items: Array<{
        snippet: {
          position: number;
          title: string;
          resourceId: { videoId: string };
          thumbnails?: { medium?: { url: string } };
        };
      }>;
      nextPageToken?: string;
      pageInfo?: { totalResults: number };
    };

    for (const item of data.items) {
      if (videos.length >= MAX_PLAYLIST_VIDEOS) break;
      // Skip deleted/private videos
      if (item.snippet.title === 'Deleted video' || item.snippet.title === 'Private video') continue;
      videos.push({
        videoId: item.snippet.resourceId.videoId,
        title: item.snippet.title,
        position: item.snippet.position,
        thumbnailUrl: item.snippet.thumbnails?.medium?.url ?? null,
      });
    }

    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }

  return {
    videos,
    totalVideos: videos.length,
    playlistTitle,
  };
}
