/**
 * useMusicSync: the current song, its lyrics, and shuffle/repeat.
 * The catalogue comes from data/library.ts. Lyrics are always requested for the
 * length of the audio that really plays, because synced lines only fit that
 * recording (see matchLyricsToAudio).
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { DEMO } from '../demo/demoMode';
import { DEMO_TRACKS, DEMO_NOW_PLAYING } from '../demo/demoData';
import { parseLrc, type LyricLine } from '../utils/lrcParser';
import { getCachedLyrics, loadLyrics } from '../utils/mediaCache';
import type { LyricsResult } from '../api/lrclib';
import { scopedStorageKey, safeLocalSet } from '../utils/authStore';
import { LIBRARY_TRACKS, refreshTrack } from '../data/library';
import { checkBackendHealth, fetchRadioheadTracksFromBackend, GO_BACKEND_URL, type BackendRadioheadTrack } from '../api/backend';

const allTracks = () => (DEMO ? DEMO_TRACKS : LIBRARY_TRACKS);

export interface LyricsState {
  lines: LyricLine[];
  plain: string | null;
  status: 'loading' | 'ready' | 'error';
  instrumental: boolean;
  /** Timed for a slightly different recording of the song. */
  approximate: boolean;
}
const LOADING: LyricsState = { lines: [], plain: null, status: 'loading', instrumental: false, approximate: false };

const toState = (r: LyricsResult): LyricsState => ({
  lines: r.syncedLyrics ? parseLrc(r.syncedLyrics) : [],
  plain: r.syncedLyrics ? null : r.plainLyrics,
  status: 'ready',
  instrumental: r.instrumental,
  approximate: r.match === 'approx',
});

// Two recordings closer than this share the same timing
const SAME_LENGTH_MS = 2500;

export function useMusicSync(accountEmail?: string | null) {
  const savedTrackKey = scopedStorageKey(accountEmail, 'kasatune_saved_track');
  const savedTrackIdKey = scopedStorageKey(accountEmail, 'kasatune_saved_track_id');

  const [tracks, setTracks] = useState<BackendRadioheadTrack[]>(allTracks);
  const [activeTrack, setActiveTrack] = useState<BackendRadioheadTrack>(() => {
    if (DEMO) return DEMO_NOW_PLAYING;
    try {
      const saved = JSON.parse(localStorage.getItem(savedTrackKey) || 'null');
      if (saved?.title && saved?.artist) return refreshTrack(saved);
    } catch {}
    return allTracks()[0]; // replaced by the #1 song once the charts are in
  });
  const [isShuffle, setIsShuffle] = useState(false);
  const [isRepeat, setIsRepeat] = useState(false);
  const [lyrics, setLyrics] = useState<LyricsState>(LOADING);

  // Optional Go backend (local development only)
  useEffect(() => {
    if (!GO_BACKEND_URL || DEMO) return;
    let alive = true;
    (async () => {
      if (!(await checkBackendHealth()).isOnline) return;
      const extra = await fetchRadioheadTracksFromBackend();
      if (!alive || !extra?.length) return;
      const known = new Set(allTracks().map((t) => t.id));
      setTracks([...allTracks(), ...extra.filter((t) => !known.has(t.id))]);
    })();
    return () => {
      alive = false;
    };
  }, []);

  // ---- Lyrics --------------------------------------------------------------
  const requestRef = useRef<{ track: BackendRadioheadTrack; durationMs: number; token: number } | null>(null);

  const requestLyrics = useCallback((track: BackendRadioheadTrack, durationMs: number, keepCurrent = false) => {
    const token = (requestRef.current?.token || 0) + 1;
    requestRef.current = { track, durationMs, token };
    if (DEMO) {
      setLyrics({ ...LOADING, status: 'ready', lines: parseLrc(track.syncedLyrics) });
      return;
    }
    const cached = getCachedLyrics(track.artist, track.title, durationMs);
    if (cached) {
      setLyrics(toState(cached));
      return;
    }
    if (!keepCurrent) setLyrics(LOADING);
    loadLyrics(track, durationMs).then(
      (result) => {
        if (requestRef.current?.token !== token) return;
        setLyrics((prev) => (keepCurrent && result.match === 'none' && prev.lines.length > 0 ? { ...prev, approximate: true } : toState(result)));
      },
      () => {
        if (requestRef.current?.token !== token) return;
        setLyrics((prev) => (prev.lines.length > 0 || prev.plain ? prev : { ...LOADING, status: 'error' }));
      }
    );
  }, []);

  /** The audio reported its real length: get the lyrics made for that version if it differs. */
  const matchLyricsToAudio = useCallback(
    (audioMs: number) => {
      const current = requestRef.current;
      if (DEMO || !current || audioMs < 1000) return;
      if (Math.abs(current.durationMs - audioMs) <= SAME_LENGTH_MS) return;
      requestLyrics(current.track, audioMs, true);
    },
    [requestLyrics]
  );

  const retryLyrics = useCallback(() => {
    const current = requestRef.current;
    if (current) requestLyrics(current.track, current.durationMs);
  }, [requestLyrics]);

  const initialTrackRef = useRef(activeTrack);
  useEffect(() => {
    requestLyrics(initialTrackRef.current, initialTrackRef.current.durationMs);
  }, [requestLyrics]);

  // ---- Current song --------------------------------------------------------
  /** `exact` keeps the given audio version instead of the catalogue's (Live Sync). */
  const selectTrack = useCallback(
    (raw: BackendRadioheadTrack, exact = false): BackendRadioheadTrack => {
      const track = exact ? raw : refreshTrack(raw);
      setActiveTrack(track);
      requestLyrics(track, track.durationMs);
      safeLocalSet(savedTrackIdKey, track.id);
      safeLocalSet(savedTrackKey, JSON.stringify(track));
      return track;
    },
    [requestLyrics, savedTrackIdKey, savedTrackKey]
  );

  const toggleShuffle = useCallback(() => setIsShuffle((prev) => !prev), []);
  const toggleRepeat = useCallback(() => setIsRepeat((prev) => !prev), []);

  return {
    tracks,
    activeTrack,
    lyrics,
    isShuffle,
    isRepeat,
    selectTrack,
    matchLyricsToAudio,
    retryLyrics,
    toggleShuffle,
    toggleRepeat,
  };
}
