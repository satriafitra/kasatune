/**
 * Playback clocks live outside React state: they tick several times a second,
 * and only the few components that show the time (or the current lyric line)
 * should re-render for them.
 */
import { useSyncExternalStore } from 'react';

export interface Clock {
  get: () => number;
  set: (value: number) => void;
  subscribe: (listener: () => void) => () => void;
}

function createClock(): Clock {
  let value = 0;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      if (next === value) return;
      value = next;
      listeners.forEach((l) => l());
    },
    subscribe: (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

/** Position of our own audio, in seconds. */
export const audioClock = createClock();
/** Position of the friend's song, in ms. */
export const friendClock = createClock();
/** What the player and the lyrics show, in ms (own audio, or the friend's in Live Sync). */
export const displayClock = createClock();

/** Re-renders only when the selected value changes. */
export function useClock<T extends number | string | boolean>(clock: Clock, select: (value: number) => T): T {
  return useSyncExternalStore(clock.subscribe, () => select(clock.get()));
}
export const useClockValue = (clock: Clock) => useClock(clock, (v) => v);
