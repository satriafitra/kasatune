/**
 * The bundled song catalogue, served by /api/music?action=library.
 * main.tsx loads it before the app starts, so the rest of the code can read it
 * synchronously. Lyrics are not part of it: they are fetched per song.
 */
import type { BackendRadioheadTrack } from '../api/backend';
import { DEMO } from '../demo/demoMode';

declare const __LIBRARY_VERSION__: string;

export let LIBRARY_TRACKS: BackendRadioheadTrack[] = [];
const byId = new Map<string, BackendRadioheadTrack>();
const byKey = new Map<string, BackendRadioheadTrack>();

const squash = (s: string) => (s || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');
const keyOf = (t: { artist: string; title: string }) => `${squash(t.artist)}|${squash(t.title)}`;

export function setLibrary(tracks: BackendRadioheadTrack[]) {
  LIBRARY_TRACKS = tracks;
  byId.clear();
  byKey.clear();
  for (const t of tracks) {
    byId.set(t.id, t);
    if (!byKey.has(keyOf(t))) byKey.set(keyOf(t), t);
  }
}

export async function loadLibrary(): Promise<void> {
  // The version is a hash of the catalogue, so the browser keeps this answer for good
  const url = `/api/music?action=library&v=${__LIBRARY_VERSION__}`;
  let error: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, attempt * 700));
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { tracks } = await res.json();
      if (!Array.isArray(tracks) || tracks.length === 0) throw new Error('empty catalogue');
      setLibrary(tracks);
      return;
    } catch (err) {
      error = err;
    }
  }
  throw error;
}

/**
 * Saved copies (liked songs, playlists, the queue, the last played song) can be
 * older than the catalogue. Take the audio source and length from the catalogue
 * and drop lyrics that were stored inside the song.
 */
export function refreshTrack<T extends BackendRadioheadTrack>(track: T): T {
  if (!track || DEMO) return track;
  const { syncedLyrics: _s, plainLyrics: _p, ...rest } = track;
  const own = byId.get(track.id) || byKey.get(keyOf(track));
  return (own ? { ...rest, previewUrl: own.previewUrl, durationMs: own.durationMs } : rest) as T;
}
