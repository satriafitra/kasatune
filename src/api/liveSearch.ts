/**
 * Music discovery client: search, artists, albums, charts.
 * All data comes from our own /api/music backend (see api/music.ts), cached by
 * musicApi.ts. Functions throw when the backend cannot be reached, so screens
 * can tell "nothing found" from "could not load".
 */

import type { BackendRadioheadTrack } from './backend';
import { DEMO } from '../demo/demoMode';
import * as demo from '../demo/demoData';
import { getMusic, musicUrl, peekMusic, POLICY } from './musicApi';
import { sameSong } from '../utils/songIdentity';

export function isValidImageUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.includes('/artist//') || trimmed.includes('/cover//')) return false;
  if (trimmed.includes('d41d8cd98f00b204e9800998ecf8427e')) return false;
  if (trimmed.includes('images.genius.com')) return false;
  if (trimmed.includes('images.unsplash.com/photo-1511671782779')) return false;
  return true;
}

/**
 * Distinguishes genuine artist portraits/photos (e.g. Deezer /images/artist/...)
 * from album covers (/covers/radiohead.jpg, mzstatic album art, /images/cover/...).
 */
export function isArtistPortraitUrl(url?: string | null): boolean {
  if (!isValidImageUrl(url)) return false;
  const lower = (url || '').toLowerCase();
  if (lower.includes('/images/artist/')) return true;
  if (lower.endsWith('/covers/vander.jpg') || lower.endsWith('/covers/riskiinrahim.jpg')) return true;
  return false;
}

/** The same recording: same id, or same credited artist, title and version ("Song (Live)" is another one). */
export function isSameTrack(
  a?: Partial<BackendRadioheadTrack> | null,
  b?: Partial<BackendRadioheadTrack> | null
): boolean {
  if (!a || !b) return false;
  if (a.id && a.id === b.id) return true;
  if (!a.title || !b.title || !a.artist || !b.artist) return false;
  return sameSong({ title: a.title, artist: a.artist }, { title: b.title, artist: b.artist });
}

/** Position of a song in a list. The exact entry wins over an equal song elsewhere in the list. */
export function indexOfTrack(list: BackendRadioheadTrack[], track: BackendRadioheadTrack): number {
  const exact = list.findIndex((t) => t.id === track.id);
  return exact >= 0 ? exact : list.findIndex((t) => isSameTrack(t, track));
}

/**
 * Builds an accurate full-song stream URL with artist, title, and expected duration
 * so the backend matches the exact original studio recording & lyric timing.
 */
export function buildStreamUrl(artist: string, title: string, durationMs?: number): string {
  const cleanArtist = (artist || '').trim();
  const cleanTitle = (title || '').trim();
  const q = `${cleanArtist} ${cleanTitle}`.trim();
  const sec = durationMs && durationMs > 1000 ? Math.round(durationMs / 1000) : 0;
  const params = new URLSearchParams({ q, artist: cleanArtist, title: cleanTitle });
  if (sec > 0) params.set('duration', String(sec));
  return `/api/stream?${params.toString()}`;
}

export interface LiveAlbumItem {
  id: string; // e.g. `online-artist-${id}`
  name: string;
  artist: string;
  albumTitle: string;
  year?: number;
  releaseDate?: string;
  imageUrl: string;
  trackCount?: number;
  /** Apple Music collection id, or "dz<id>" for a Deezer album. */
  collectionId?: number | string;
  type: 'album' | 'artist';
  genre?: string;
  nb_fan?: number;
}

export interface GenreItem {
  id: number;
  name: string;
  imageUrl: string;
}

export interface LiveHomeDiscovery {
  year: number;
  topGlobal: BackendRadioheadTrack[];
  topIndonesia: BackendRadioheadTrack[];
  topArtists: LiveAlbumItem[];
  newAlbums: LiveAlbumItem[];
  genres: GenreItem[];
  fetchedAt: number;
}

export interface GenreChart {
  tracks: BackendRadioheadTrack[];
  artists: LiveAlbumItem[];
}

const tidy = (q: string) => q.trim().replace(/\s+/g, ' ').toLowerCase();

export async function fetchArtistPortraitPhoto(artistName: string, signal?: AbortSignal, deezerId?: string): Promise<string | null> {
  if (DEMO) return demo.demoArtistByName(artistName)?.banner || null;
  const name = tidy(artistName || '');
  if (!name) return null;
  try {
    return (await getMusic<{ imageUrl: string | null }>(musicUrl('portrait', { name, id: deezerId }), POLICY.portrait, { signal })).imageUrl;
  } catch {
    return null; // the page falls back to the cover
  }
}

async function search<T>(type: string, query: string, limit: number | undefined, signal?: AbortSignal): Promise<T[]> {
  const q = tidy(query);
  if (q.length < 2) return [];
  return (await getMusic<{ items: T[] }>(musicUrl('search', { type, q, limit }), POLICY.search, { signal })).items;
}

export async function searchLiveArtists(query: string, signal?: AbortSignal): Promise<LiveAlbumItem[]> {
  if (DEMO) return demo.demoSearchArtists(query);
  return search<LiveAlbumItem>('artists', query, undefined, signal);
}

export async function searchLiveAlbums(query: string, limit = 24, signal?: AbortSignal): Promise<LiveAlbumItem[]> {
  if (DEMO) return demo.demoSearchAlbums(query).slice(0, limit);
  return search<LiveAlbumItem>('albums', query, limit, signal);
}

export async function searchLiveMusic(query: string, limit = 15, signal?: AbortSignal): Promise<BackendRadioheadTrack[]> {
  if (DEMO) return demo.demoSearchTracks(query, limit);
  return search<BackendRadioheadTrack>('tracks', query, limit, signal);
}

export async function fetchAlbumTracks(collectionId: number | string): Promise<BackendRadioheadTrack[]> {
  if (DEMO) return demo.demoAlbumTracks(collectionId);
  return (await getMusic<{ tracks: BackendRadioheadTrack[] }>(musicUrl('album', { id: collectionId }), POLICY.album)).tracks;
}

/** `deezerId` tells artists with the same name apart. */
/** Albums of exactly this artist, newest first. */
export async function fetchArtistAlbums(name: string, deezerId?: string, signal?: AbortSignal): Promise<LiveAlbumItem[]> {
  if (DEMO) return (await searchLiveAlbums(name, 24, signal)).filter((a) => a.type === 'album' && a.artist.trim().toLowerCase() === name.trim().toLowerCase());
  return (await getMusic<{ items: LiveAlbumItem[] }>(musicUrl('discography', { name, id: deezerId }), POLICY.artist, { signal })).items;
}

/** The Deezer id of the artist who sings this song, for names that several artists share. */
export async function fetchArtistIdOf(name: string, song: string): Promise<string | null> {
  return (await getMusic<{ id: string | null }>(musicUrl('artistid', { name, song }), POLICY.artist)).id;
}

export async function fetchArtistTracks(artistName: string, deezerId?: string): Promise<BackendRadioheadTrack[]> {
  if (DEMO) return demo.demoArtistTracks(artistName);
  const name = tidy(decodeURIComponent(artistName.replace(/^online-artist-/, '')));
  if (!name) return [];
  return (await getMusic<{ tracks: BackendRadioheadTrack[] }>(musicUrl('artist', { name, id: deezerId }), POLICY.artist)).tracks;
}

/** Songs of the same kind, by this artist and similar ones. */
export async function fetchSimilarTracks(track: BackendRadioheadTrack): Promise<BackendRadioheadTrack[]> {
  if (DEMO) return demo.DEMO_TRACKS;
  const url = musicUrl('similar', { artist: track.artist, title: track.title, genre: track.mood });
  return (await getMusic<{ tracks: BackendRadioheadTrack[] }>(url, POLICY.similar)).tracks;
}

/** Last known Home data, for an instant first paint. */
export const peekHomeDiscovery = (): LiveHomeDiscovery | null =>
  DEMO ? demo.demoHomeDiscovery() : peekMusic<LiveHomeDiscovery>(musicUrl('home'));

export async function fetchHomeDiscovery(forceRefresh = false): Promise<LiveHomeDiscovery> {
  if (DEMO) return demo.demoHomeDiscovery();
  return getMusic<LiveHomeDiscovery>(musicUrl('home'), POLICY.home, { force: forceRefresh });
}

export async function fetchGenreChart(id: number, signal?: AbortSignal): Promise<GenreChart> {
  if (DEMO) return demo.demoGenreChart(id);
  return getMusic<GenreChart>(musicUrl('genre', { id }), POLICY.genre, { signal });
}
