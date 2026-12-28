/**
 * useAudioEngine
 * One <audio> element for the whole app, plus a hidden YouTube IFrame player
 * as a last-resort fallback for songs the stream API cannot resolve.
 *
 * Load order for a track (fastest first):
 *   1. RAM blob cache            (instant, already fully downloaded)
 *   2. Cache Storage blob        (a few ms, survives reloads)
 *   3. Resolved stream src       (signed token / direct file, shared via CDN)
 *   4. YouTube IFrame fallback   (when the server only found video ids)
 *
 * The playback position lives in audioClock (utils/clock.ts), not in React
 * state, so a playing song does not re-render the app.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  getSyncCachedAudioUrl,
  getCachedAudioUrl,
  prefetchAudioTrack,
  getCachedYtFallback,
  setCachedYtFallback,
  needsResolve,
  getSyncResolvedSource,
  resolvePlaybackSource,
  invalidateResolvedSource,
} from '../utils/mediaCache';
import { scopedStorageKey } from '../utils/authStore';
import { audioClock } from '../utils/clock';

let ytApiPromise: Promise<any> | null = null;
function loadYouTubeIframeApi(): Promise<any> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const w = window as any;
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prevReady = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      try {
        prevReady?.();
      } catch {}
      resolve(w.YT);
    };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      document.head.appendChild(s);
    }
    setTimeout(() => resolve(w.YT?.Player ? w.YT : null), 8000);
  });
  return ytApiPromise;
}

export interface AudioEngine {
  isPlaying: boolean;
  /** True while a track is loading or the network stalls mid-song. */
  isBuffering: boolean;

  duration: number; // seconds
  volume: number;
  setVolume: (v: number) => void;
  play: () => Promise<void>;
  pause: () => void;
  togglePlay: () => Promise<void>;
  seekToSeconds: (seconds: number) => void;
  loadTrack: (url: string, durationSec: number, autoPlay?: boolean, initialTimeSec?: number) => void;
}

interface UseAudioEngineOptions {
  onEnded?: () => void;
  onAudioError?: () => void;
  accountEmail?: string | null;
}

const CLOCK_TICK_MS = 100;
const PLAYTIME_SAVE_MS = 4000;
// Cache the whole current song only after playback has settled, so the
// background download never competes with the first seconds of streaming.
const CACHE_CURRENT_AFTER_MS = 6000;
const VOLUME_KEY = 'kasatune_volume_v1';

const isFiniteDuration = (d: number) => Number.isFinite(d) && d > 0;

export function useAudioEngine(options?: UseAudioEngineOptions): AudioEngine {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playtimeKey = scopedStorageKey(options?.accountEmail, 'kasatune_saved_playtime');
  const playtimeKeyRef = useRef(playtimeKey);
  playtimeKeyRef.current = playtimeKey;

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);

  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState<number>(() => {
    try {
      const v = parseFloat(localStorage.getItem(VOLUME_KEY) || '');
      if (v >= 0 && v <= 1) return v;
    } catch {}
    return 0.85;
  });

  const volumeRef = useRef(volume);
  const durationRef = useRef(0);
  const currentTimeRef = useRef(0);
  const pendingSeekRef = useRef<number | null>(null);
  const lastPlaytimeSaveRef = useRef(0);

  const loadTokenRef = useRef(0);
  const logicalUrlRef = useRef('');
  const desiredPlayRef = useRef(false);
  const retriedTokenRef = useRef(-1);
  const cacheTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isYtRef = useRef(false);
  const ytPlayerRef = useRef<any>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytQueueRef = useRef<string[]>([]);
  const ytIdxRef = useRef(0);
  // What the YouTube player should have loaded; it can become ready after the song changed
  const ytWantRef = useRef<{ videoId: string; start: number; play: boolean } | null>(null);

  const onEndedRef = useRef(options?.onEnded);
  onEndedRef.current = options?.onEnded;
  const onAudioErrorRef = useRef(options?.onAudioError);
  onAudioErrorRef.current = options?.onAudioError;

  const savePlaytime = useCallback((sec: number, force = false) => {
    const now = Date.now();
    if (!force && now - lastPlaytimeSaveRef.current < PLAYTIME_SAVE_MS) return;
    lastPlaytimeSaveRef.current = now;
    try {
      localStorage.setItem(playtimeKeyRef.current, String(sec));
    } catch {}
  }, []);

  const updateDuration = useCallback((d: number) => {
    if (!isFiniteDuration(d)) return;
    if (Math.abs(durationRef.current - d) > 0.5) {
      durationRef.current = d;
      setDuration(d);
    }
  }, []);

  const setPlaying = useCallback((v: boolean) => {
    setIsPlaying(v);
    if (!v) setIsBuffering(false);
  }, []);

  // ---- YouTube IFrame fallback -------------------------------------------
  const startYtFallback = useCallback(
    async (videoIds: string[], shouldPlay: boolean, seekSec: number, token: number) => {
      if (!videoIds.length || loadTokenRef.current !== token) return;
      setIsBuffering(shouldPlay);
      const YT = await loadYouTubeIframeApi();
      if (loadTokenRef.current !== token) return;
      if (!YT?.Player) {
        setIsBuffering(false);
        onAudioErrorRef.current?.();
        return;
      }

      isYtRef.current = true;
      ytQueueRef.current = videoIds;
      ytIdxRef.current = 0;
      audioRef.current?.pause();

      if (!ytContainerRef.current) {
        const div = document.createElement('div');
        div.style.cssText =
          'position:fixed;width:2px;height:2px;bottom:0;right:0;opacity:0.001;pointer-events:none;z-index:-1;overflow:hidden;';
        div.appendChild(document.createElement('div'));
        document.body.appendChild(div);
        ytContainerRef.current = div;
      }

      const first = videoIds[0];
      const start = Math.floor(seekSec);
      ytWantRef.current = { videoId: first, start, play: shouldPlay };
      if (ytPlayerRef.current?.loadVideoById) {
        try {
          ytPlayerRef.current.setVolume(Math.round(volumeRef.current * 100));
          if (shouldPlay) ytPlayerRef.current.loadVideoById({ videoId: first, startSeconds: start });
          else ytPlayerRef.current.cueVideoById({ videoId: first, startSeconds: start });
          return;
        } catch {}
      }

      if (ytPlayerRef.current) return; // still starting up: onReady loads the wanted video

      ytPlayerRef.current = new YT.Player(ytContainerRef.current.firstElementChild as HTMLElement, {
        height: '2',
        width: '2',
        videoId: first,
        playerVars: {
          autoplay: 0, // started in onReady, only if this is still the current song
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          playsinline: 1,
          start,
          origin: window.location.origin,
        },
        events: {
          onReady: (ev: any) => {
            const want = ytWantRef.current;
            if (!isYtRef.current || !want) return;
            try {
              ev.target.unMute?.();
              ev.target.setVolume?.(Math.round(volumeRef.current * 100));
              const target = { videoId: want.videoId, startSeconds: want.start };
              if (desiredPlayRef.current) ev.target.loadVideoById(target);
              else ev.target.cueVideoById(target);
            } catch {}
          },
          onStateChange: (ev: any) => {
            const S = (window as any).YT?.PlayerState;
            if (!S) return;
            if (!isYtRef.current) {
              // Another song took over: this one must not play underneath it
              if (ev.data === S.PLAYING || ev.data === S.BUFFERING) ev.target.stopVideo?.();
              return;
            }
            if (ev.data === S.PLAYING) {
              setIsPlaying(true);
              setIsBuffering(false);
              try {
                updateDuration(ev.target.getDuration?.());
              } catch {}
            } else if (ev.data === S.BUFFERING) {
              setIsBuffering(true);
            } else if (ev.data === S.PAUSED) {
              setPlaying(false);
            } else if (ev.data === S.ENDED) {
              setPlaying(false);
              onEndedRef.current?.();
            }
          },
          onError: () => {
            if (!isYtRef.current) return;
            const next = ytIdxRef.current + 1;
            if (next < ytQueueRef.current.length) {
              ytIdxRef.current = next;
              try {
                ytPlayerRef.current?.loadVideoById({ videoId: ytQueueRef.current[next], startSeconds: 0 });
                return;
              } catch {}
            }
            setPlaying(false);
            onAudioErrorRef.current?.();
          },
        },
      });
    },
    [setPlaying, updateDuration]
  );

  const stopYt = useCallback(() => {
    if (!isYtRef.current) return;
    isYtRef.current = false;
    ytWantRef.current = null;
    try {
      ytPlayerRef.current?.stopVideo?.();
    } catch {}
  }, []);

  // ---- <audio> element lifecycle -----------------------------------------
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.volume = volumeRef.current;
    audioRef.current = audio;

    const onPlay = () => setIsPlaying(true);
    const onPlaying = () => setIsBuffering(false);
    const onWaiting = () => {
      if (!audio.paused) setIsBuffering(true);
    };
    const onPause = () => {
      if (isYtRef.current) return;
      setIsPlaying(false);
      // A pause caused by switching tracks must not hide the loading state
      if (!desiredPlayRef.current) setIsBuffering(false);
      if (audio.currentTime > 0) savePlaytime(audio.currentTime, true);
    };
    const onEnded = () => {
      setPlaying(false);
      onEndedRef.current?.();
    };
    const onLoadedMetadata = () => {
      updateDuration(audio.duration);
      const target = pendingSeekRef.current;
      if (target !== null && target > 0) {
        pendingSeekRef.current = null;
        const maxSafe = isFiniteDuration(audio.duration) ? Math.max(0, audio.duration - 0.25) : target;
        try {
          audio.currentTime = Math.min(maxSafe, target);
        } catch {}
      }
    };
    const onTimeUpdate = () => {
      if (isYtRef.current || Number.isNaN(audio.currentTime)) return;
      currentTimeRef.current = audio.currentTime;
      if (!audio.paused) savePlaytime(audio.currentTime);
    };
    const onError = async () => {
      const token = loadTokenRef.current;
      const logical = logicalUrlRef.current;
      if (!logical || isYtRef.current || !audio.getAttribute('src')) return;

      // One retry per load: the resolved src may have expired, so resolve again
      if (needsResolve(logical) && retriedTokenRef.current !== token) {
        retriedTokenRef.current = token;
        invalidateResolvedSource(logical);
        const fresh = await resolvePlaybackSource(logical);
        if (loadTokenRef.current !== token) return;
        if (fresh?.src) {
          pendingSeekRef.current = currentTimeRef.current > 0 ? currentTimeRef.current : null;
          audio.src = fresh.src;
          audio.load();
          if (desiredPlayRef.current) audio.play().catch(() => setPlaying(false));
          return;
        }
        const ids = fresh?.ytIds?.length ? fresh.ytIds : getCachedYtFallback(logical);
        if (ids && ids.length) {
          await startYtFallback(ids, desiredPlayRef.current, currentTimeRef.current, token);
          return;
        }
      }

      setPlaying(false);
      if (loadTokenRef.current === token) onAudioErrorRef.current?.();
    };
    const onBeforeUnload = () => {
      if (currentTimeRef.current > 0) savePlaytime(currentTimeRef.current, true);
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('canplay', onPlaying);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('durationchange', onLoadedMetadata);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('error', onError);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('canplay', onPlaying);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('durationchange', onLoadedMetadata);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('error', onError);
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (cacheTimerRef.current) clearTimeout(cacheTimerRef.current);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, [savePlaytime, setPlaying, startYtFallback, updateDuration]);

  // ---- Clock --------------------------------------------------------------
  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      let t = currentTimeRef.current;
      if (isYtRef.current && ytPlayerRef.current?.getCurrentTime) {
        try {
          const cur = ytPlayerRef.current.getCurrentTime();
          if (typeof cur === 'number' && !Number.isNaN(cur)) t = cur;
          updateDuration(ytPlayerRef.current.getDuration?.());
        } catch {}
        savePlaytime(t);
      } else if (audioRef.current && !audioRef.current.paused) {
        t = audioRef.current.currentTime;
      }
      currentTimeRef.current = t;
      audioClock.set(t);
    }, CLOCK_TICK_MS);
    return () => clearInterval(id);
  }, [isPlaying, savePlaytime, updateDuration]);

  // ---- Track loading -----------------------------------------------------
  const loadTrack = useCallback(
    (url: string, durationSec: number, autoPlay = true, initialTimeSec = 0) => {
      const audio = audioRef.current;
      if (!audio) return;

      const token = ++loadTokenRef.current;
      logicalUrlRef.current = url || '';
      desiredPlayRef.current = autoPlay;
      stopYt();
      if (cacheTimerRef.current) clearTimeout(cacheTimerRef.current);

      const safeDuration = durationSec > 0 ? durationSec : 0;
      const safeInitial = Math.max(0, safeDuration > 0 ? Math.min(safeDuration, initialTimeSec) : initialTimeSec);
      currentTimeRef.current = safeInitial;
      audioClock.set(safeInitial);
      durationRef.current = safeDuration;
      setDuration(safeDuration);
      pendingSeekRef.current = safeInitial > 0 ? safeInitial : null;

      audio.pause();
      setIsPlaying(false);
      setIsBuffering(Boolean(autoPlay && url));

      if (!url) {
        audio.removeAttribute('src');
        audio.load();
        return;
      }

      const start = (src: string, fromCache: boolean) => {
        if (loadTokenRef.current !== token) return;
        audio.src = src;
        audio.load();
        if (autoPlay) {
          audio.play().catch(() => {
            if (loadTokenRef.current === token) setPlaying(false);
          });
        }
        if (!fromCache) {
          // Warm the whole song into Cache Storage once playback has settled
          cacheTimerRef.current = setTimeout(() => {
            if (loadTokenRef.current === token) prefetchAudioTrack(url).catch(() => {});
          }, CACHE_CURRENT_AFTER_MS);
        }
      };

      const startFromResolved = (resolved: { src: string | null; ytIds: string[] } | null) => {
        if (loadTokenRef.current !== token) return;
        if (resolved?.src) return start(resolved.src, false);
        const ids = resolved?.ytIds?.length ? resolved.ytIds : getCachedYtFallback(url);
        if (ids && ids.length) {
          setCachedYtFallback(url, ids);
          void startYtFallback(ids, autoPlay, safeInitial, token);
          return;
        }
        start(url, false); // resolve endpoint unreachable: stream the legacy URL
      };

      // 1. Fully cached in RAM
      const ram = getSyncCachedAudioUrl(url);
      if (ram) return start(ram, true);

      // 2. Already resolved this session (e.g. prefetched as "next up")
      const known = getSyncResolvedSource(url);

      // 3. Cache Storage, then resolution
      getCachedAudioUrl(url)
        .then((disk) => {
          if (loadTokenRef.current !== token) return;
          if (disk) return start(disk, true);
          if (known) return startFromResolved(known);
          return resolvePlaybackSource(url).then(startFromResolved);
        })
        .catch(() => startFromResolved(known));
    },
    [setPlaying, startYtFallback, stopYt]
  );

  // ---- Transport ---------------------------------------------------------
  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    if (audioRef.current) audioRef.current.volume = clamped;
    if (isYtRef.current) {
      try {
        ytPlayerRef.current?.setVolume?.(Math.round(clamped * 100));
      } catch {}
    }
    try {
      localStorage.setItem(VOLUME_KEY, String(clamped));
    } catch {}
  }, []);

  const play = useCallback(async () => {
    desiredPlayRef.current = true;
    if (isYtRef.current && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.unMute?.();
        ytPlayerRef.current.setVolume?.(Math.round(volumeRef.current * 100));
        ytPlayerRef.current.playVideo?.();
      } catch {}
      return;
    }
    const audio = audioRef.current;
    if (!audio || !audio.getAttribute('src')) return;
    if (audio.readyState < 3) setIsBuffering(true);
    try {
      await audio.play();
    } catch {
      setPlaying(false);
    }
  }, [setPlaying]);

  const pause = useCallback(() => {
    desiredPlayRef.current = false;
    if (isYtRef.current) {
      try {
        ytPlayerRef.current?.pauseVideo?.();
      } catch {}
    } else {
      audioRef.current?.pause();
    }
    setPlaying(false);
    savePlaytime(currentTimeRef.current, true);
  }, [savePlaytime, setPlaying]);

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const togglePlay = useCallback(async () => {
    if (isPlayingRef.current) pause();
    else await play();
  }, [play, pause]);

  const seekToSeconds = useCallback(
    (seconds: number) => {
      const max = durationRef.current > 0 ? durationRef.current : Number.MAX_SAFE_INTEGER;
      const clamped = Math.max(0, Math.min(max, seconds));
      currentTimeRef.current = clamped;
      audioClock.set(clamped);
      savePlaytime(clamped, true);

      if (isYtRef.current) {
        try {
          ytPlayerRef.current?.seekTo?.(clamped, true);
        } catch {}
        return;
      }
      const audio = audioRef.current;
      if (audio && audio.readyState >= 1 && isFiniteDuration(audio.duration)) {
        pendingSeekRef.current = null;
        audio.currentTime = Math.min(Math.max(0, audio.duration - 0.25), clamped);
      } else {
        pendingSeekRef.current = clamped;
      }
    },
    [savePlaytime]
  );

  return {
    isPlaying,
    isBuffering,
    duration,
    volume,
    setVolume,
    play,
    pause,
    togglePlay,
    seekToSeconds,
    loadTrack,
  };
}
