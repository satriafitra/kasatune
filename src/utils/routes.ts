/**
 * URL routes: every screen and state has its own link (deep links, the
 * Back button, and page-by-page import with html.to.design).
 *
 *   /                      Home            ?panel=nowplaying|lyrics|queue
 *   /explore               Explore         ?q=  ?genre=
 *   /artist/:id            Artist          (demo: 1-8)
 *   /album/:id             Album           (demo: 1-12)
 *   /playlist/:id          Playlist        (demo: 1-4)  ?modal=edit-playlist
 *   /favorites             Liked Songs     ?modal=edit-playlist
 *   /playlists             Your playlists  ?modal=new-playlist
 *   /artists               Followed artists ?modal=add-artist
 *   /live                  Live Sync
 *   /lyrics                Full-screen synced lyrics
 *   /settings, /profile    Settings & profile
 *   /login, /signup        Auth
 *   /ui8-kit               Design system / UI kit
 *
 * On phones `?player=open|lyrics|queue` opens the full player sheet.
 */

import type { PinnedServerItem } from '../components/AddAlbumModal';

export type RouteKind =
  | 'home'
  | 'explore'
  | 'artist'
  | 'album'
  | 'playlist'
  | 'favorites'
  | 'playlists'
  | 'artists'
  | 'live'
  | 'lyrics'
  | 'settings';

export interface AppRoute {
  kind: RouteKind;
  id?: string;
  q?: string;
  genre?: string;
  panel?: 'nowplaying' | 'lyrics' | 'queue' | null;
  player?: 'song' | 'lyrics' | 'queue' | null;
  modal?: 'edit-playlist' | 'new-playlist' | 'add-artist' | null;
}

export type AuthRoute = 'login' | 'signup' | null;

export function getAuthRoute(pathname = window.location.pathname): AuthRoute {
  if (/^\/login\/?$/.test(pathname)) return 'login';
  if (/^\/(signup|sign-up|register)\/?$/.test(pathname)) return 'signup';
  return null;
}

export function isUi8KitRoute(pathname = window.location.pathname): boolean {
  return /^\/ui8-kit\/?$/.test(pathname);
}

export function isSettingsPath(pathname = window.location.pathname): boolean {
  return /^\/(settings|profile)(\/|$)/.test(pathname);
}

export function parseRoute(loc: Location = window.location): AppRoute {
  const params = new URLSearchParams(loc.search);
  const parts = loc.pathname.split('/').filter(Boolean);
  const [head, rawId] = parts;
  const id = rawId ? decodeURIComponent(rawId) : undefined;

  const panelParam = params.get('panel');
  const panel = panelParam === 'nowplaying' || panelParam === 'lyrics' || panelParam === 'queue' ? panelParam : null;
  const playerParam = params.get('player');
  const player =
    playerParam === 'open' || playerParam === 'song'
      ? 'song'
      : playerParam === 'lyrics' || playerParam === 'queue'
        ? playerParam
        : null;
  const modalParam = params.get('modal');
  const modal =
    modalParam === 'edit-playlist' || modalParam === 'new-playlist' || modalParam === 'add-artist' ? modalParam : null;

  const base: Pick<AppRoute, 'panel' | 'player' | 'modal'> = { panel, player, modal } as Pick<AppRoute, 'panel' | 'player' | 'modal'>;
  switch (head) {
    case 'explore':
    case 'search':
      return { kind: 'explore', q: params.get('q') || '', genre: params.get('genre') || '', ...base };
    case 'artist':
      return id ? { kind: 'artist', id, ...base } : { kind: 'artists', ...base };
    case 'album':
      return id ? { kind: 'album', id, ...base } : { kind: 'home', ...base };
    case 'playlist':
      return id ? { kind: 'playlist', id, ...base } : { kind: 'playlists', ...base };
    case 'favorites':
    case 'liked':
      return { kind: 'favorites', ...base };
    case 'playlists':
    case 'library':
      return { kind: 'playlists', ...base };
    case 'artists':
      return { kind: 'artists', ...base };
    case 'live':
      return { kind: 'live', ...base };
    case 'lyrics':
      return { kind: 'lyrics', ...base };
    case 'settings':
    case 'profile':
      return { kind: 'settings', ...base };
    default:
      return { kind: 'home', ...base };
  }
}

/** The address bar path for the section that is open. */
export function sectionPath(
  section: string,
  entity: PinnedServerItem | null,
  explore: { q: string; genre: string },
  lyricsFull: boolean
): string {
  if (lyricsFull) return '/lyrics';
  if (section === 'home') return '/';
  if (section === 'explore') {
    const p = new URLSearchParams();
    if (explore.q) p.set('q', explore.q);
    if (explore.genre) p.set('genre', explore.genre);
    const qs = p.toString();
    return qs ? `/explore?${qs}` : '/explore';
  }
  if (section === 'favorites' || section === 'playlists' || section === 'artists') return `/${section}`;
  if (section === 'friend') return '/live';
  if (section.startsWith('playlist-')) return `/playlist/${encodeURIComponent(section.slice('playlist-'.length))}`;
  if (entity?.collectionId && entity.type !== 'artist') return `/album/${entity.collectionId}`;
  return `/artist/${encodeURIComponent(section)}`;
}
