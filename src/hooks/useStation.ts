/**
 * The station: songs of the same kind that follow a song by themselves.
 *
 * `order` is what has played plus what comes next, so Previous walks back
 * through it. A new song that is not in it starts a fresh continuation.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BackendRadioheadTrack } from '../api/backend';
import { fetchSimilarTracks, isSameTrack } from '../api/liveSearch';
import { LIBRARY_TRACKS, refreshTrack } from '../data/library';
import { localSimilar, mixTracks } from '../utils/station';

type Track = BackendRadioheadTrack;
const KEEP_BEHIND = 50;
const REFILL_AT = 3;

const findLast = (list: Track[], t: Track) => {
  for (let i = list.length - 1; i >= 0; i--) if (isSameTrack(list[i], t)) return i;
  return -1;
};

export function useStation(activeTrack: Track, enabled: boolean, recentTracks: Track[]) {
  const [order, setOrder] = useState<Track[]>([]);
  const orderRef = useRef(order);
  const recentRef = useRef(recentTracks);
  recentRef.current = recentTracks;
  const activeRef = useRef(activeTrack);
  activeRef.current = activeTrack;
  const jobRef = useRef<{ seed: Track; done: Promise<void> } | null>(null);
  /** Song whose refill brought nothing new, so it is not asked again and again. */
  const drainedRef = useRef('');

  const commit = useCallback((next: Track[]) => {
    orderRef.current = next;
    setOrder(next);
  }, []);

  /** Load songs like `seed` and put them behind `played`. */
  const fill = useCallback(
    (seed: Track): Promise<void> => {
      if (jobRef.current && isSameTrack(jobRef.current.seed, seed)) return jobRef.current.done;
      const job = { seed, done: Promise.resolve() };
      jobRef.current = job;
      job.done = (async () => {
        let pool: Track[] = [];
        try {
          pool = await fetchSimilarTracks(seed);
        } catch {}
        if (pool.length === 0) pool = localSimilar(seed, LIBRARY_TRACKS);
        if (pool.length === 0) pool = recentRef.current;
        if (jobRef.current !== job) return; // another song took over meanwhile
        jobRef.current = null;
        const before = orderRef.current;
        const added = mixTracks(pool.map(refreshTrack), before, recentRef.current);
        if (added.length === 0) drainedRef.current = seed.id;
        commit([...before, ...added]);
      })();
      return job.done;
    },
    [commit]
  );

  /** The listener picked this song: forget what was coming and follow the new song. */
  const start = useCallback(
    (track: Track) => {
      const now = findLast(orderRef.current, activeRef.current);
      const behind = orderRef.current.slice(0, now + 1).filter((t) => !isSameTrack(t, track));
      jobRef.current = null;
      drainedRef.current = '';
      commit([...behind.slice(-KEEP_BEHIND), track]);
    },
    [commit]
  );

  const position = useMemo(() => findLast(order, activeTrack), [order, activeTrack]);
  const upNext = useMemo(() => (enabled && position >= 0 ? order.slice(position + 1) : []), [enabled, order, position]);

  useEffect(() => {
    if (!enabled || !activeTrack?.title) return;
    if (position < 0) start(activeTrack); // a queued or restored song
    else if (upNext.length < REFILL_AT && drainedRef.current !== activeTrack.id) void fill(activeTrack);
  }, [enabled, activeTrack, position, upNext.length, start, fill]);

  /** The next song, waiting for the station when it is still loading. */
  const nextTrack = useCallback(async (): Promise<Track | null> => {
    const from = activeRef.current;
    const pick = () => {
      const i = findLast(orderRef.current, from);
      return i >= 0 ? orderRef.current[i + 1] || null : null;
    };
    if (pick()) return pick();
    if (findLast(orderRef.current, from) < 0) start(from);
    await fill(from);
    // Everything of this kind has played: begin again with what was heard longest ago
    return pick() || orderRef.current.find((t) => !isSameTrack(t, from)) || null;
  }, [fill, start]);

  const previousTrack = position > 0 ? order[position - 1] : null;
  return { upNext, start, nextTrack, previousTrack };
}
