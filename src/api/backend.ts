/**
 * Optional Go backend client (see /backend).
 * Production on Vercel does not need it: everything runs through the /api
 * serverless functions. It is only contacted when VITE_BACKEND_URL is set,
 * e.g. VITE_BACKEND_URL=http://localhost:8080 while developing the Go server.
 */

export interface BackendRadioheadTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  category?: string;
  year: number;
  coverUrl: string;
  previewUrl: string;
  durationMs: number;
  bpm?: number;
  mood?: string;
  /** Catalogue songs: synced lyrics are available. */
  synced?: boolean;
  syncedLyrics?: string;
  plainLyrics?: string;
  dominantColors?: string[];
  spotifyUrl?: string;
}

export interface BackendApiResponse<T> {
  success: boolean;
  message: string;
  count?: number;
  data: T;
}

export const GO_BACKEND_URL: string | null = ((import.meta.env.VITE_BACKEND_URL as string | undefined) || '').replace(/\/$/, '') || null;
const BACKEND_BASE_URL = GO_BACKEND_URL || '';

/**
 * Check if the Go backend server is reachable and healthy
 */
export async function checkBackendHealth(): Promise<{ isOnline: boolean; trackCount: number; message: string }> {
  if (!GO_BACKEND_URL) return { isOnline: false, trackCount: 0, message: 'Go backend disabled' };
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);

    const res = await fetch(`${BACKEND_BASE_URL}/api/health`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const json: BackendApiResponse<{ artist: string; trackCount: number }> = await res.json();
      return {
        isOnline: true,
        trackCount: json.data?.trackCount || 0,
        message: json.message || 'Go Backend Online',
      };
    }
  } catch {
    // Backend offline or unreachable
  }

  return {
    isOnline: false,
    trackCount: 0,
    message: 'Backend offline, using client cache',
  };
}

/**
 * Fetch the full Radiohead discography from Go backend
 */
export async function fetchRadioheadTracksFromBackend(): Promise<BackendRadioheadTrack[] | null> {
  if (!GO_BACKEND_URL) return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(`${BACKEND_BASE_URL}/api/radiohead/tracks`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const json: BackendApiResponse<BackendRadioheadTrack[]> = await res.json();
      if (json.success && Array.isArray(json.data)) {
        return json.data;
      }
    }
  } catch {
    // Network fault
  }

  return null;
}

/**
 * Trigger live on-demand scraper on the Go backend
 */
export async function triggerBackendScrape(): Promise<BackendRadioheadTrack[] | null> {
  if (!GO_BACKEND_URL) return null;
  try {
    const res = await fetch(`${BACKEND_BASE_URL}/api/radiohead/scrape`);
    if (res.ok) {
      const json: BackendApiResponse<BackendRadioheadTrack[]> = await res.json();
      if (json.success && Array.isArray(json.data)) {
        return json.data;
      }
    }
  } catch {
    // Scrape failed
  }
  return null;
}
