/** The last songs this account really played, newest first (kept on this device). */
import { useCallback, useState } from 'react';
import type { BackendRadioheadTrack } from '../api/backend';
import { DEMO } from '../demo/demoMode';
import { DEMO_LIKED } from '../demo/demoData';
import { refreshTrack } from '../data/library';
import { isSameTrack } from '../api/liveSearch';
import { safeLocalSet, scopedStorageKey } from '../utils/authStore';

const MAX = 30;

export function useRecentTracks(accountEmail?: string | null) {
  const key = scopedStorageKey(accountEmail, 'kasatune_recent_tracks_v1');
  const [recentTracks, setRecentTracks] = useState<BackendRadioheadTrack[]>(() => {
    if (DEMO) return DEMO_LIKED;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(saved) ? saved.filter((t) => t?.id && t?.title).map(refreshTrack) : [];
    } catch {
      return [];
    }
  });

  const addRecentTrack = useCallback(
    (track: BackendRadioheadTrack) => {
      if (DEMO) return;
      setRecentTracks((prev) => {
        if (isSameTrack(prev[0], track)) return prev;
        const next = [track, ...prev.filter((t) => !isSameTrack(t, track))].slice(0, MAX);
        safeLocalSet(key, JSON.stringify(next));
        return next;
      });
    },
    [key]
  );
  return { recentTracks, addRecentTrack };
}
