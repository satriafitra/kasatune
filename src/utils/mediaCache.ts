/**
 * Multi-Layer Media & Lyrics Cache + Background Prefetcher
 * Makes rapid & random (shuffle) track switching near-instant:
 * - In-memory LRU Blob URL cache (instant 0ms playback & scrubbing)
 * - Persistent Browser Cache Storage API ('kasatune-audio-v4') across reloads
 * - Persistent Lyrics cache ('kasatune_lyrics_cache_v3') for instant synced lyrics
 * - Persistent YouTube fallback videoIds cache ('kasatune_yt_vid_cache_v3')
 * - Deduplicated background Range-stitching fetcher (compatible with Vercel 4MB chunk cap)
 */

import { fetchLyrics, type LyricsResult } from '../api/lrclib';

// Older versions could hold another song or recording than the title says
if (typeof window !== 'undefined' && 'caches' in window) {
  for (const old of ['kasatune-audio-v1', 'kasatune-audio-v2', 'kasatune-audio-v3']) void caches.delete(old).catch(() => {});
}
const AUDIO_CACHE_NAME = 'kasatune-audio-v4';
const MAX_RAM_BLOBS = 16;
const MAX_PERSISTENT_AUDIO = 24;
const MAX_AUDIO_BYTES = 14 * 1024 * 1024; // Safety cap: 14MB per track
const LYRICS_STORAGE_KEY = 'kasatune_lyrics_cache_v3';
const YT_FALLBACK_STORAGE_KEY = 'kasatune_yt_vid_cache_v3';
const MAX_LYRICS_ENTRIES = 140;
const MAX_YT_ENTRIES = 120;

export interface CachedLyricsEntry extends LyricsResult {
  ts: number;
}

// 1. RAM Blob URL LRU Cache (key = normalized streamUrl)
const ramBlobCache = new Map<string, string>();
const inFlightAudio = new Map<string, Promise<string | null>>();
const cachedStatusListeners = new Set<() => void>();

function notifyCacheListeners() {
  cachedStatusListeners.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
}

export function subscribeMediaCache(listener: () => void): () => void {
  cachedStatusListeners.add(listener);
  return () => {
    cachedStatusListeners.delete(listener);
  };
}

export function normalizeAudioCacheKey(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('blob:')) return trimmed;
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://kasatune.vercel.app';
    const u = new URL(trimmed, base);
    if (u.pathname === '/api/stream') {
      const artist = (u.searchParams.get('artist') || '').trim().toLowerCase();
      const title = (u.searchParams.get('title') || '').trim().toLowerCase();
      const q = (u.searchParams.get('q') || '').trim().toLowerCase();
      const id = (u.searchParams.get('id') || '').trim();
      if (id) return `${base}/api/stream?id=${encodeURIComponent(id)}`;
      if (artist || title) {
        const sec = u.searchParams.get('duration');
        return `${base}/api/stream?artist=${encodeURIComponent(artist)}&title=${encodeURIComponent(title)}${sec ? `&d=${sec}` : ''}`;
      }
      if (q) return `${base}/api/stream?q=${encodeURIComponent(q)}`;
    }
    return u.toString();
  } catch {
    return trimmed;
  }
}

function setRamBlob(key: string, blobUrl: string) {
  if (ramBlobCache.has(key)) {
    const prev = ramBlobCache.get(key);
    ramBlobCache.delete(key);
    if (prev && prev !== blobUrl) {
      try {
        URL.revokeObjectURL(prev);
      } catch {}
    }
  }
  ramBlobCache.set(key, blobUrl);
  while (ramBlobCache.size > MAX_RAM_BLOBS) {
    const oldestKey = ramBlobCache.keys().next().value;
    if (!oldestKey) break;
    const oldestUrl = ramBlobCache.get(oldestKey);
    ramBlobCache.delete(oldestKey);
    if (oldestUrl) {
      try {
        URL.revokeObjectURL(oldestUrl);
      } catch {}
    }
  }
  notifyCacheListeners();
}

export function isAudioInRamCache(url: string): boolean {
  const key = normalizeAudioCacheKey(url);
  return Boolean(key && ramBlobCache.has(key));
}

export function getSyncCachedAudioUrl(url: string): string | null {
  const key = normalizeAudioCacheKey(url);
  if (!key) return null;
  const hit = ramBlobCache.get(key);
  if (!hit) return null;
  // Touch LRU
  ramBlobCache.delete(key);
  ramBlobCache.set(key, hit);
  return hit;
}

export async function getCachedAudioUrl(url: string): Promise<string | null> {
  const syncHit = getSyncCachedAudioUrl(url);
  if (syncHit) return syncHit;

  const key = normalizeAudioCacheKey(url);
  if (!key || typeof window === 'undefined' || !('caches' in window)) return null;

  try {
    const cache = await window.caches.open(AUDIO_CACHE_NAME);
    const match = await cache.match(key);
    if (!match) return null;
    const blob = await match.blob();
    if (!blob || blob.size < 4096) return null;
    const blobUrl = URL.createObjectURL(blob);
    setRamBlob(key, blobUrl);
    return blobUrl;
  } catch {
    return null;
  }
}

async function persistAudioBlob(key: string, blob: Blob, mimeType: string) {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(AUDIO_CACHE_NAME);
    const response = new Response(blob, {
      status: 200,
      headers: {
        'Content-Type': mimeType || blob.type || 'audio/mpeg',
        'Content-Length': String(blob.size),
        'X-Kasatune-Cached-At': String(Date.now()),
      },
    });
    await cache.put(key, response);

    // Prune oldest entries if exceeding MAX_PERSISTENT_AUDIO
    const keys = await cache.keys();
    if (keys.length > MAX_PERSISTENT_AUDIO) {
      const overflow = keys.length - MAX_PERSISTENT_AUDIO;
      for (let i = 0; i < overflow; i++) {
        await cache.delete(keys[i]);
      }
    }
  } catch {}
}

// ---------------------------------------------------------------------------
// Source resolution
// `/api/stream?artist=&title=` URLs are logical: the server has to search and
// resolve them first. `?resolve=1` returns a ready-to-stream `src` (a signed
// token URL or a direct file URL). That JSON is CDN-cached, so every listener
// shares one resolution per song, and we keep it here so the next/previous
// track starts without waiting on a search.
// ---------------------------------------------------------------------------
export interface ResolvedSource {
  src: string | null; // playable URL, or null when only a YouTube fallback exists
  ytIds: string[];
  ts: number;
}

const RESOLVE_TTL_MS = 25 * 60 * 1000;
const RESOLVE_STORAGE_KEY = 'kasatune_resolved_src_v4';
const resolvedSources = new Map<string, ResolvedSource>();
const inFlightResolves = new Map<string, Promise<ResolvedSource | null>>();

(function hydrateResolvedSources() {
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(RESOLVE_STORAGE_KEY) : null;
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, ResolvedSource>;
    const now = Date.now();
    Object.entries(parsed || {}).forEach(([k, v]) => {
      if (v && now - v.ts < RESOLVE_TTL_MS) resolvedSources.set(k, v);
    });
  } catch {}
})();

function persistResolvedSources() {
  try {
    const entries = [...resolvedSources.entries()].slice(-60);
    sessionStorage.setItem(RESOLVE_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {}
}

/** True for logical `/api/stream` URLs that still need a server-side lookup. */
export function needsResolve(url: string): boolean {
  const u = (url || '').trim();
  if (!u || u.startsWith('blob:')) return false;
  try {
    const parsed = new URL(u, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
    return parsed.pathname === '/api/stream' && !parsed.searchParams.has('tk');
  } catch {
    return false;
  }
}

export function getSyncResolvedSource(url: string): ResolvedSource | null {
  if (!needsResolve(url)) return { src: url, ytIds: [], ts: Date.now() };
  const key = normalizeAudioCacheKey(url);
  const hit = resolvedSources.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > RESOLVE_TTL_MS) {
    resolvedSources.delete(key);
    return null;
  }
  return hit;
}

export function invalidateResolvedSource(url: string) {
  resolvedSources.delete(normalizeAudioCacheKey(url));
  persistResolvedSources();
}

export function resolvePlaybackSource(url: string, signal?: AbortSignal): Promise<ResolvedSource | null> {
  const sync = getSyncResolvedSource(url);
  if (sync) return Promise.resolve(sync);

  const key = normalizeAudioCacheKey(url);
  const existing = inFlightResolves.get(key);
  if (existing) return existing;

  const job = (async (): Promise<ResolvedSource | null> => {
    try {
      const sep = url.includes('?') ? '&' : '?';
      const res = await fetch(`${url}${sep}resolve=1`, { signal });
      if (!res.ok) return null;
      const data = await res.json();
      const ytIds: string[] = Array.isArray(data?.videoIds)
        ? data.videoIds.filter((v: unknown) => typeof v === 'string' && v)
        : data?.videoId
        ? [data.videoId]
        : [];
      const entry: ResolvedSource = {
        src: data?.ok && typeof data.src === 'string' ? data.src : null,
        ytIds,
        ts: Date.now(),
      };
      if (!entry.src && ytIds.length > 0) setCachedYtFallback(url, ytIds);
      if (!entry.src && ytIds.length === 0) return null;
      resolvedSources.set(key, entry);
      persistResolvedSources();
      return entry;
    } catch {
      return null;
    } finally {
      inFlightResolves.delete(key);
    }
  })();

  inFlightResolves.set(key, job);
  return job;
}

// ---------------------------------------------------------------------------
// Full-track download (Range-stitched, Vercel responses are capped near 4MB)
// ---------------------------------------------------------------------------
const DOWNLOAD_CHUNK_BYTES = 4_000_000;

async function downloadFullAudioBlob(
  url: string,
  signal?: AbortSignal
): Promise<{ blob: Blob; mimeType: string } | null> {
  const resolved = await resolvePlaybackSource(url, signal);
  const src = resolved ? resolved.src : url;
  if (!src) return null; // YouTube-only track: nothing to download

  const firstRes = await fetch(src, {
    headers: { Range: `bytes=0-${DOWNLOAD_CHUNK_BYTES - 1}` },
    signal,
  });
  if (!firstRes.ok) {
    if (resolved && src !== url) invalidateResolvedSource(url);
    return null;
  }

  const mimeType = firstRes.headers.get('content-type') || 'audio/mp4';
  if (mimeType.includes('application/json') || mimeType.includes('text/html')) return null;

  const firstChunk = new Uint8Array(await firstRes.arrayBuffer());
  if (firstChunk.byteLength < 4096) return null;

  const contentRange = firstRes.headers.get('content-range');
  const m = contentRange ? /bytes\s+(\d+)-(\d+)\/(\d+)/i.exec(contentRange) : null;
  if (firstRes.status === 200 || !m) {
    return { blob: new Blob([firstChunk], { type: mimeType }), mimeType };
  }

  const total = parseInt(m[3], 10);
  if (!Number.isFinite(total) || total <= firstChunk.byteLength) {
    return { blob: new Blob([firstChunk], { type: mimeType }), mimeType };
  }
  if (total > MAX_AUDIO_BYTES) return null;

  const chunks: Uint8Array[] = [firstChunk];
  let offset = firstChunk.byteLength;
  // Server may return smaller chunks than asked; bound by size, not a fixed count
  const maxHops = Math.ceil(total / (256 * 1024)) + 2;
  for (let hop = 0; offset < total && hop < maxHops; hop++) {
    if (signal?.aborted) return null;
    const reqEnd = Math.min(total - 1, offset + DOWNLOAD_CHUNK_BYTES - 1);
    const nextRes = await fetch(src, { headers: { Range: `bytes=${offset}-${reqEnd}` }, signal });
    if (!nextRes.ok) return null;
    const part = new Uint8Array(await nextRes.arrayBuffer());
    if (part.byteLength === 0) break;
    chunks.push(part);
    offset += part.byteLength;
  }
  if (offset < total) return null;

  return { blob: new Blob(chunks as BlobPart[], { type: mimeType }), mimeType };
}

export function prefetchAudioTrack(url: string, signal?: AbortSignal): Promise<string | null> {
  const key = normalizeAudioCacheKey(url);
  if (!key || url.startsWith('blob:')) return Promise.resolve(url || null);

  const ramHit = getSyncCachedAudioUrl(url);
  if (ramHit) return Promise.resolve(ramHit);

  const existing = inFlightAudio.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const diskHit = await getCachedAudioUrl(url);
      if (diskHit) return diskHit;

      const downloaded = await downloadFullAudioBlob(url, signal);
      if (!downloaded) return null;

      const blobUrl = URL.createObjectURL(downloaded.blob);
      setRamBlob(key, blobUrl);
      await persistAudioBlob(key, downloaded.blob, downloaded.mimeType);
      return blobUrl;
    } catch {
      return null;
    } finally {
      inFlightAudio.delete(key);
    }
  })();

  inFlightAudio.set(key, promise);
  return promise;
}

/** Info for the Settings page. */
export async function getAudioCacheStats(): Promise<{ tracks: number; bytes: number | null; quota: number | null }> {
  let tracks = 0;
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const cache = await window.caches.open(AUDIO_CACHE_NAME);
      tracks = (await cache.keys()).length;
    }
  } catch {}
  let bytes: number | null = null;
  let quota: number | null = null;
  try {
    const est = await navigator.storage?.estimate?.();
    if (est) {
      bytes = est.usage ?? null;
      quota = est.quota ?? null;
    }
  } catch {}
  return { tracks, bytes, quota };
}

export async function clearAudioCache(): Promise<void> {
  ramBlobCache.forEach((blobUrl) => {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {}
  });
  ramBlobCache.clear();
  resolvedSources.clear();
  try {
    sessionStorage.removeItem(RESOLVE_STORAGE_KEY);
  } catch {}
  try {
    if ('caches' in window) await window.caches.delete(AUDIO_CACHE_NAME);
  } catch {}
  notifyCacheListeners();
}

// 2. YouTube Fallback videoIds Cache (instant fallback without re-probing 404 /api/stream)
let ytFallbackMap: Record<string, { ids: string[]; ts: number }> | null = null;

function loadYtFallbackMap(): Record<string, { ids: string[]; ts: number }> {
  if (ytFallbackMap) return ytFallbackMap;
  try {
    const raw = localStorage.getItem(YT_FALLBACK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        ytFallbackMap = parsed;
        return ytFallbackMap!;
      }
    }
  } catch {}
  ytFallbackMap = {};
  return ytFallbackMap;
}

export function getCachedYtFallback(url: string): string[] | null {
  const key = normalizeAudioCacheKey(url);
  if (!key) return null;
  const map = loadYtFallbackMap();
  const entry = map[key];
  if (!entry || !Array.isArray(entry.ids) || entry.ids.length === 0) return null;
  // Valid for 24h
  if (Date.now() - entry.ts > 24 * 60 * 60 * 1000) {
    delete map[key];
    return null;
  }
  return entry.ids;
}

export function setCachedYtFallback(url: string, ids: string[]) {
  const key = normalizeAudioCacheKey(url);
  if (!key || !ids.length) return;
  const map = loadYtFallbackMap();
  map[key] = { ids, ts: Date.now() };
  const keys = Object.keys(map);
  if (keys.length > MAX_YT_ENTRIES) {
    keys.sort((a, b) => (map[a].ts || 0) - (map[b].ts || 0));
    for (let i = 0; i < keys.length - MAX_YT_ENTRIES; i++) {
      delete map[keys[i]];
    }
  }
  try {
    localStorage.setItem(YT_FALLBACK_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

// 3. Lyrics cache (RAM + localStorage) for instant lyrics on a track switch.
// Keyed by song AND audio length: another recording needs another timing.
let lyricsCacheMap: Record<string, CachedLyricsEntry> | null = null;
const inFlightLyrics = new Map<string, Promise<CachedLyricsEntry>>();
const LYRICS_TTL = 14 * 24 * 60 * 60 * 1000;
const NO_LYRICS_TTL = 6 * 60 * 60 * 1000;

function makeLyricsKey(artist: string, title: string, durationMs?: number): string {
  const sec = durationMs && durationMs > 1000 ? Math.round(durationMs / 1000) : 0;
  return `${(artist || '').toLowerCase().trim()}::${(title || '').toLowerCase().trim()}::${sec}`;
}

function loadLyricsCacheMap(): Record<string, CachedLyricsEntry> {
  if (lyricsCacheMap) return lyricsCacheMap;
  lyricsCacheMap = {};
  try {
    // Older timings and matches
    for (const old of ['kasatune_lyrics_cache_v1', 'kasatune_lyrics_cache_v2', 'kasatune_yt_vid_cache_v1', 'kasatune_yt_vid_cache_v2']) localStorage.removeItem(old);
    const parsed = JSON.parse(localStorage.getItem(LYRICS_STORAGE_KEY) || '{}');
    if (parsed && typeof parsed === 'object') lyricsCacheMap = parsed;
  } catch {}
  return lyricsCacheMap!;
}

export function getCachedLyrics(artist: string, title: string, durationMs?: number): CachedLyricsEntry | null {
  const hit = loadLyricsCacheMap()[makeLyricsKey(artist, title, durationMs)];
  if (!hit) return null;
  return Date.now() - hit.ts < (hit.match === 'none' ? NO_LYRICS_TTL : LYRICS_TTL) ? hit : null;
}

function setCachedLyrics(key: string, entry: CachedLyricsEntry) {
  const map = loadLyricsCacheMap();
  map[key] = entry;
  const keys = Object.keys(map);
  if (keys.length > MAX_LYRICS_ENTRIES) {
    keys.sort((a, b) => (map[a].ts || 0) - (map[b].ts || 0));
    for (const k of keys.slice(0, keys.length - MAX_LYRICS_ENTRIES)) delete map[k];
  }
  try {
    localStorage.setItem(LYRICS_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

/** Cached or fetched lyrics. Rejects when the backend cannot be reached. */
export function loadLyrics(track: { id?: string; title: string; artist: string }, durationMs?: number): Promise<CachedLyricsEntry> {
  const hit = getCachedLyrics(track.artist, track.title, durationMs);
  if (hit) return Promise.resolve(hit);
  const key = makeLyricsKey(track.artist, track.title, durationMs);
  const running = inFlightLyrics.get(key);
  if (running) return running;
  const job = fetchLyrics(track.title, track.artist, durationMs, track.id)
    .then((res) => {
      const entry: CachedLyricsEntry = { ...res, ts: Date.now() };
      setCachedLyrics(key, entry);
      return entry;
    })
    .finally(() => inFlightLyrics.delete(key));
  inFlightLyrics.set(key, job);
  return job;
}
