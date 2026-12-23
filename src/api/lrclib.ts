import { DEMO } from '../demo/demoMode';
import { musicUrl } from './musicApi';

/**
 * Lyrics client (/api/music?action=lyrics). The backend picks the version whose
 * length fits the audio, because synced lyrics only line up with that one.
 */
export interface LyricsResult {
  syncedLyrics: string | null;
  plainLyrics: string | null;
  instrumental: boolean;
  /** 'approx': timed for a slightly different recording. */
  match: 'exact' | 'approx' | 'plain' | 'none';
}

export const NO_LYRICS: LyricsResult = { syncedLyrics: null, plainLyrics: null, instrumental: false, match: 'none' };

/** Throws when the backend cannot be reached (so a failure is never cached as "no lyrics"). */
export async function fetchLyrics(title: string, artist: string, durationMs?: number, id?: string): Promise<LyricsResult> {
  if (DEMO || !title.trim()) return NO_LYRICS;
  const duration = durationMs && durationMs > 1000 ? Math.round(durationMs / 1000) : undefined;
  const res = await fetch(musicUrl('lyrics', { artist: artist.trim(), title: title.trim(), duration, id }));
  if (!res.ok) throw new Error(`lyrics: HTTP ${res.status}`);
  return res.json();
}
