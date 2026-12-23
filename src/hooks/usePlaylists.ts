/**
 * usePlaylists
 * User-made playlists (separate from Favorites), scoped per account and kept in
 * localStorage. Each playlist stores full track objects so songs from search,
 * artist pages or the home feed stay playable without a re-fetch.
 */

import { useCallback, useEffect, useState } from 'react';
import type { BackendRadioheadTrack } from '../api/backend';
import { safeLocalSet } from '../utils/authStore';
import { refreshTrack } from '../data/library';

export interface UserPlaylist {
  id: string;
  name: string;
  description?: string;
  /** Custom cover (data URL from the gallery, or https URL). Empty = collage of song covers. */
  coverUrl?: string;
  tracks: BackendRadioheadTrack[];
  createdAt: number;
  updatedAt: number;
}

/** Section id used in navigation: `playlist-<id>` */
export const PLAYLIST_SECTION_PREFIX = 'playlist-';

export function playlistIdFromSection(section: string | null | undefined): string | null {
  return section && section.startsWith(PLAYLIST_SECTION_PREFIX) ? section.slice(PLAYLIST_SECTION_PREFIX.length) : null;
}

const STORAGE_KEY = 'kasatune_playlists_v1';
const MAX_PLAYLISTS = 100;
const MAX_TRACKS_PER_PLAYLIST = 500;

function storageKeyFor(accountKey?: string | null): string {
  return accountKey ? `${STORAGE_KEY}::${accountKey.trim().toLowerCase()}` : STORAGE_KEY;
}

export function normalizePlaylists(raw: unknown): UserPlaylist[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p): p is UserPlaylist => Boolean(p && typeof p === 'object' && typeof (p as UserPlaylist).id === 'string'))
    .map((p) => ({
      id: p.id,
      name: String(p.name || 'Playlist').slice(0, 80),
      description: typeof p.description === 'string' ? p.description.slice(0, 200) : undefined,
      coverUrl: typeof p.coverUrl === 'string' && p.coverUrl ? p.coverUrl : undefined,
      tracks: Array.isArray(p.tracks) ? p.tracks.filter((t) => t && typeof t.id === 'string').map(refreshTrack) : [],
      createdAt: Number(p.createdAt) || Date.now(),
      updatedAt: Number(p.updatedAt) || Date.now(),
    }))
    .slice(0, MAX_PLAYLISTS);
}

function readPlaylists(key: string): UserPlaylist[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? normalizePlaylists(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function usePlaylists(accountKey?: string | null, onMutate?: () => void) {
  const key = storageKeyFor(accountKey);
  const [playlists, setPlaylists] = useState<UserPlaylist[]>(() => readPlaylists(key));

  useEffect(() => {
    setPlaylists(readPlaylists(key));
  }, [key]);

  const commit = useCallback(
    (updater: (prev: UserPlaylist[]) => UserPlaylist[]) => {
      onMutate?.();
      setPlaylists((prev) => {
        const next = updater(prev);
        safeLocalSet(key, JSON.stringify(next));
        return next;
      });
    },
    [key, onMutate]
  );

  /** Restore from the account vault (only when nothing is stored locally). */
  const hydratePlaylists = useCallback(
    (incoming: unknown) => {
      const list = normalizePlaylists(incoming);
      if (list.length === 0) return;
      setPlaylists((prev) => {
        if (prev.length > 0) return prev;
        safeLocalSet(key, JSON.stringify(list));
        return list;
      });
    },
    [key]
  );

  const createPlaylist = useCallback(
    (name: string, firstTrack?: BackendRadioheadTrack): string => {
      const id = newId();
      const now = Date.now();
      const clean = name.trim().slice(0, 80) || 'New playlist';
      commit((prev) => [
        { id, name: clean, tracks: firstTrack ? [refreshTrack(firstTrack)] : [], createdAt: now, updatedAt: now },
        ...prev,
      ].slice(0, MAX_PLAYLISTS));
      return id;
    },
    [commit]
  );

  const renamePlaylist = useCallback(
    (id: string, name: string) => {
      const clean = name.trim().slice(0, 80);
      if (!clean) return;
      commit((prev) => prev.map((p) => (p.id === id ? { ...p, name: clean, updatedAt: Date.now() } : p)));
    },
    [commit]
  );

  const updatePlaylistDetails = useCallback(
    (id: string, details: { name?: string; description?: string; coverUrl?: string | null }) => {
      commit((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const next: UserPlaylist = { ...p, updatedAt: Date.now() };
          if (details.name !== undefined && details.name.trim()) next.name = details.name.trim().slice(0, 80);
          if (details.description !== undefined) next.description = details.description.trim().slice(0, 200) || undefined;
          if (details.coverUrl !== undefined) next.coverUrl = details.coverUrl || undefined;
          return next;
        })
      );
    },
    [commit]
  );

  const deletePlaylist = useCallback(
    (id: string) => commit((prev) => prev.filter((p) => p.id !== id)),
    [commit]
  );

  const addTrack = useCallback(
    (id: string, track: BackendRadioheadTrack) => {
      commit((prev) =>
        prev.map((p) => {
          if (p.id !== id || p.tracks.some((t) => t.id === track.id)) return p;
          return { ...p, tracks: [...p.tracks, refreshTrack(track)].slice(0, MAX_TRACKS_PER_PLAYLIST), updatedAt: Date.now() };
        })
      );
    },
    [commit]
  );

  const removeTrack = useCallback(
    (id: string, trackId: string) => {
      commit((prev) =>
        prev.map((p) => (p.id === id ? { ...p, tracks: p.tracks.filter((t) => t.id !== trackId), updatedAt: Date.now() } : p))
      );
    },
    [commit]
  );

  return { playlists, createPlaylist, renamePlaylist, updatePlaylistDetails, deletePlaylist, addTrack, removeTrack, hydratePlaylists };
}
