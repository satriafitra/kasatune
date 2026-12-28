/**
 * The bundled song catalogue, served by /api/music?action=library.
 * main.tsx loads it before the app starts, so the rest of the code can read it
 * synchronously. Lyrics are not part of it: they are fetched per song.
 */
import type { BackendRadioheadTrack } from '../api/backend';
import { DEMO } from '../demo/demoMode';
import { songKey } from '../utils/songIdentity';

declare const __LIBRARY_VERSION__: string;

export let LIBRARY_TRACKS: BackendRadioheadTrack[] = [];
const byId = new Map<string, BackendRadioheadTrack>();
const byKey = new Map<string, BackendRadioheadTrack>();

export function setLibrary(tracks: BackendRadioheadTrack[]) {
  LIBRARY_TRACKS = tracks;
  byId.clear();
  byKey.clear();
  for (const t of tracks) {
    byId.set(t.id, t);
    for (const id of (t as { otherIds?: string[] }).otherIds || []) byId.set(id, t);
    if (!byKey.has(songKey(t))) byKey.set(songKey(t), t);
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
 * older than the catalogue. The catalogue decides everything about its own songs
 * (names, cover, audio, length); lyrics stored inside a song are dropped.
 */
export function refreshTrack<T extends BackendRadioheadTrack>(track: T): T {
  if (!track || DEMO) return track;
  const { syncedLyrics: _s, plainLyrics: _p, ...rest } = track;
  const own = byId.get(track.id) || byKey.get(songKey(track));
  if (!own) return rest as T;
  // Keep the saved id: likes and playlists refer to it
  return { ...rest, ...own, id: track.id } as unknown as T;
}
