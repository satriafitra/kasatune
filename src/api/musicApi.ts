/**
 * Client for /api/music, with a browser cache on top.
 *
 * Reads go memory -> Cache Storage -> network. Answers younger than `fresh`
 * are used as they are; older ones (up to `stale`) are shown at once and
 * refreshed in the background. If the network fails, any older answer is used.
 */

const CACHE_NAME = 'kasatune-api-v3';
// v1: before artists were matched by exact name; v2: search answers without popularity
if (typeof window !== 'undefined' && 'caches' in window) for (const old of ['kasatune-api-v1', 'kasatune-api-v2']) void caches.delete(old).catch(() => {});
const MAX_ENTRIES = 160;
const STAMP = 'x-kasatune-at';
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

interface CachePolicy {
  fresh: number;
  stale: number;
}
export const POLICY = {
  home: { fresh: 10 * MIN, stale: 2 * DAY },
  genre: { fresh: HOUR, stale: 7 * DAY },
  similar: { fresh: DAY, stale: 14 * DAY },
  search: { fresh: 6 * HOUR, stale: 3 * DAY },
  artist: { fresh: 12 * HOUR, stale: 14 * DAY },
  album: { fresh: 7 * DAY, stale: 30 * DAY },
  portrait: { fresh: 14 * DAY, stale: 60 * DAY },
} satisfies Record<string, CachePolicy>;

export class MusicApiError extends Error {}

interface Entry {
  at: number;
  data: unknown;
}
const memory = new Map<string, Entry>();
const inFlight = new Map<string, Promise<unknown>>();

const hasCacheStorage = () => typeof window !== 'undefined' && 'caches' in window;

async function readDisk(url: string): Promise<Entry | null> {
  if (!hasCacheStorage()) return null;
  try {
    const res = await (await caches.open(CACHE_NAME)).match(url);
    if (!res) return null;
    return { at: Number(res.headers.get(STAMP)) || 0, data: await res.json() };
  } catch {
    return null;
  }
}

async function writeDisk(url: string, entry: Entry) {
  if (!hasCacheStorage()) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(
      url,
      new Response(JSON.stringify(entry.data), { headers: { 'Content-Type': 'application/json', [STAMP]: String(entry.at) } })
    );
    const keys = await cache.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES))) await cache.delete(k);
  } catch {}
}

function fetchFresh<T>(url: string): Promise<T> {
  const running = inFlight.get(url);
  if (running) return running as Promise<T>;
  const job = (async () => {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (!res?.ok || !(res.headers.get('content-type') || '').includes('json')) {
      throw new MusicApiError(res ? `HTTP ${res.status}` : 'network');
    }
    const entry: Entry = { at: Date.now(), data: await res.json() };
    // One service did not answer: use it now, but ask again next time
    const isIncomplete = /action=(search|similar)/.test(url) && (entry.data as { partial?: boolean } | null)?.partial;
    if (!isIncomplete) {
      memory.set(url, entry);
      void writeDisk(url, entry);
    }
    return entry.data as T;
  })().finally(() => inFlight.delete(url));
  inFlight.set(url, job);
  return job;
}

export function musicUrl(action: string, params: Record<string, string | number | undefined> = {}): string {
  const p = new URLSearchParams({ action });
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') p.set(k, String(v));
  return `/api/music?${p.toString()}`;
}

/** What is already in memory, for an instant first render. */
export function peekMusic<T>(url: string): T | null {
  return (memory.get(url)?.data as T) ?? null;
}

export async function getMusic<T>(url: string, policy: CachePolicy, options: { force?: boolean; signal?: AbortSignal } = {}): Promise<T> {
  const entry = memory.get(url) || (await readDisk(url));
  if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (entry && !memory.has(url)) memory.set(url, entry);
  const age = entry ? Date.now() - entry.at : Infinity;

  if (entry && !options.force) {
    if (age < policy.fresh) return entry.data as T;
    if (age < policy.stale) {
      fetchFresh<T>(url).catch(() => {});
      return entry.data as T;
    }
  }
  try {
    const data = await fetchFresh<T>(url);
    if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    return data;
  } catch (err) {
    if (entry && !options.signal?.aborted && !options.force) return entry.data as T;
    throw err;
  }
}

export async function clearMusicApiCache(): Promise<void> {
  memory.clear();
  try {
    if (hasCacheStorage()) await caches.delete(CACHE_NAME);
  } catch {}
}
