/**
 * App: account state, playback, queue, Live Sync and routing for every screen.
 * The playback position is not React state (utils/clock.ts), so a playing song
 * does not re-render this component.
 */

import React, { Suspense, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Plus, Radio, X, Home, Library, Search } from 'lucide-react';
import { Navbar } from './components/Navbar';
import type { KasatuneTheme } from './components/SettingsPage';
import { HomeFeed } from './components/HomeFeed';
import { ConfirmDialog, StateMessage, Toaster, toast, type ConfirmRequest } from './components/Feedback';
import {
  getSavedSessionUser,
  saveSessionUser,
  restoreAuthSession,
  hasPendingGoogleCallback,
  consumeGoogleOAuthCallback,
  logoutAccount,
  loadAccountDataSnapshot,
  saveAccountDataSnapshot,
  hydrateAccountDataSnapshot,
  safeLocalSet,
  scopedStorageKey,
  type AuthUser,
} from './utils/authStore';
import type { AlbumFilterType } from './components/DiscordServerRail';
import { matchesAlbumFilter } from './components/TrackListSidebar';
import { AlbumShowcase } from './components/AlbumShowcase';
import { DynamicLyrics } from './components/DynamicLyrics';
import { NowPlayingPanel } from './components/NowPlayingPanel';
import { QueuePanel } from './components/QueuePanel';
import { PlayerBar } from './components/PlayerBar';
import { FriendSpotifyCard } from './components/FriendSpotifyCard';
import { useSpotifyAuth } from './hooks/useSpotifyAuth';
import { useMusicSync } from './hooks/useMusicSync';
import { useAlbumColor } from './hooks/useAlbumColor';
import { useAudioEngine } from './hooks/useAudioEngine';
import { useFriendSpotify, type FriendTrack } from './hooks/useFriendSpotify';
import { useRecentTracks } from './hooks/useRecentTracks';
import { useStation } from './hooks/useStation';
import { useCustomPlaylist, DEFAULT_FAVORITES_COVER } from './hooks/useCustomPlaylist';
import { usePlaylists, PLAYLIST_SECTION_PREFIX, playlistIdFromSection } from './hooks/usePlaylists';
import { TrackActionsContext, type TrackActions } from './components/TrackMenu';
import { PlaylistsHub, PlaylistCover, FavoritesCover, isCustomFavoritesCover } from './components/PlaylistsHub';
import { EditPlaylistModal } from './components/EditPlaylistModal';
import type { BackendRadioheadTrack } from './api/backend';
import { hasNamesake, mainArtist, sameArtist, songKey, squash } from './utils/songIdentity';
import {
  searchLiveMusic,
  fetchAlbumTracks,
  fetchArtistTracks,
  fetchArtistIdOf,
  buildStreamUrl,
  searchLiveArtists,
  isValidImageUrl,
  indexOfTrack,
  isSameTrack,
  fetchHomeDiscovery,
  peekHomeDiscovery,
  type LiveAlbumItem,
  type LiveHomeDiscovery,
} from './api/liveSearch';
import { LIBRARY_TRACKS, refreshTrack } from './data/library';
import { audioClock, displayClock, friendClock } from './utils/clock';
import { sizedImage } from './utils/format';
import { lazyPage } from './utils/lazyPage';
import { DEMO, DEMO_USER, demoThemeOverride, getSilentAudioUrl } from './demo/demoMode';
import {
  DEMO_ARTISTS,
  DEMO_ALBUMS,
  DEMO_PLAYLISTS,
  DEMO_FRIEND_TRACK,
  demoArtistById,
  demoArtistByName,
  demoPinnedItem,
  demoAlbumById,
  demoAlbumPinnedItem,
} from './demo/demoData';
import { parseRoute, sectionPath, getAuthRoute, isUi8KitRoute, isSettingsPath, type AuthRoute } from './utils/routes';
import { AddAlbumModal, CATALOG_ALBUMS, type PinnedServerItem } from './components/AddAlbumModal';
import {
  isAudioInRamCache,
  loadLyrics,
  prefetchAudioTrack,
  resolvePlaybackSource,
  subscribeMediaCache,
} from './utils/mediaCache';

const loadExplore = () => import('./components/ExplorePage').then((m) => m.ExplorePage);
const loadSettings = () => import('./components/SettingsPage').then((m) => m.SettingsPage);
const ExplorePage = lazyPage(loadExplore);
const SettingsPage = lazyPage(loadSettings);
const AuthScreen = lazyPage(() => import('./components/AuthScreen').then((m) => m.AuthScreen));
const Ui8KitPage = lazyPage(() => import('./components/Ui8KitPage').then((m) => m.Ui8KitPage));

const PageFallback = <div className="h-full min-h-[50vh]" role="status" aria-label="Loading" />;

/** A page that fails to load or render shows a message instead of a blank screen. */
class PageBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error('Page failed', err);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="h-full min-h-[50vh] flex items-center justify-center">
        <StateMessage
          error
          title="Couldn’t open this page"
          message="Check your connection, then try again."
          action={{ label: 'Try again', onClick: () => window.location.reload() }}
        />
      </div>
    );
  }
}

/** The songs that play in order. `section` is the page they come from, '' for a mix. */
interface PlayList {
  id: number;
  section: string;
  tracks: BackendRadioheadTrack[];
}
const NO_LIST: PlayList = { id: 0, section: '', tracks: [] };

function trackDurationSec(track: BackendRadioheadTrack): number {
  return track.durationMs > 0 ? track.durationMs / 1000 : 0;
}

// Sections that are not an artist/album: never fetch "artist tracks" for them
function isCollectionSection(section: string): boolean {
  return (
    section === 'home' ||
    section === 'explore' ||
    section === 'friend' ||
    section === 'favorites' ||
    section === 'artists' ||
    section === 'playlists' ||
    section.startsWith(PLAYLIST_SECTION_PREFIX)
  );
}

function resolvePlayableUrl(track: BackendRadioheadTrack): string {
  if (DEMO) return getSilentAudioUrl();
  const url = (track.previewUrl || '').trim();
  if (
    !url ||
    url.includes('audio-ssl.itunes.apple.com') ||
    url.includes('cdnt-preview.dzcdn.net') ||
    (url.startsWith('/api/stream') && !url.includes('title='))
  ) {
    return buildStreamUrl(track.artist, track.title, track.durationMs);
  }
  return url;
}

/** Have the audio address and the lyrics ready before a song is played. */
async function warmTrack(raw: BackendRadioheadTrack, signal?: AbortSignal) {
  if (DEMO) return;
  const track = refreshTrack(raw);
  loadLyrics(track, track.durationMs).catch(() => {});
  await resolvePlaybackSource(resolvePlayableUrl(track), signal).catch(() => {});
}

const AuthenticatedApp: React.FC<{
  authUser: AuthUser;
  onAccountLogout: () => void;
  theme: KasatuneTheme;
  onChangeTheme: (next: KasatuneTheme) => void;
}> = ({ authUser, onAccountLogout, theme, onChangeTheme }) => {
  // Strictly account-scoped storage keys (each account starts clean and keeps its own data)
  const kPinned = scopedStorageKey(authUser.email, 'kasatune_pinned_artists_v4');
  const kQueue = scopedStorageKey(authUser.email, 'kasatune_queue_v1');
  const kActiveAlbum = scopedStorageKey(authUser.email, 'kasatune_active_album');
  const kActiveEntity = scopedStorageKey(authUser.email, 'kasatune_active_entity');
  const kFriendConn = scopedStorageKey(authUser.email, 'kasatune_is_friend_connected');
  const kSavedTrack = scopedStorageKey(authUser.email, 'kasatune_saved_track');
  const kSavedTrackId = scopedStorageKey(authUser.email, 'kasatune_saved_track_id');
  const kPlaySection = scopedStorageKey(authUser.email, 'kasatune_play_section_v1');
  const kSavedPlaytime = scopedStorageKey(authUser.email, 'kasatune_saved_playtime');
  const kDiscordId = scopedStorageKey(authUser.email, 'kasatune_discord_user_id');
  const kListeningStats = scopedStorageKey(authUser.email, 'kasatune_listening_stats_v1');

  const [rightPanelMode, setRightPanelMode] = useState<'nowplaying' | 'lyrics' | 'queue' | null>(null);
  const [isLyricsExpanded, setIsLyricsExpanded] = useState<boolean>(false);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const showNowPlaying = rightPanelMode === 'nowplaying';
  const showLyrics = rightPanelMode === 'lyrics';
  const showQueue = rightPanelMode === 'queue';
  const isDesktopDrawerOpen = Boolean(rightPanelMode && !(showLyrics && isLyricsExpanded));
  const [searchFilter, setSearchFilter] = useState('');
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreGenre, setExploreGenre] = useState('');
  const initialRouteRef = useRef(parseRoute());
  const [liveTracks, setLiveTracks] = useState<BackendRadioheadTrack[]>([]);
  const [isLoadingLive, setIsLoadingLive] = useState<boolean>(false);
  const [hasLiveError, setHasLiveError] = useState<boolean>(false);
  const [liveAttempt, setLiveAttempt] = useState(0);
  const [homeDiscovery, setHomeDiscovery] = useState<LiveHomeDiscovery | null>(() => peekHomeDiscovery());
  const [isLoadingHome, setIsLoadingHome] = useState<boolean>(true);
  const [hasHomeError, setHasHomeError] = useState<boolean>(false);
  const [listeningStats, setListeningStats] = useState<{
    totalSeconds: number;
    byArtist: Record<string, number>;
  }>(() => {
    try {
      const saved = localStorage.getItem(kListeningStats);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.totalSeconds === 'number') {
          return {
            totalSeconds: parsed.totalSeconds,
            byArtist: parsed.byArtist && typeof parsed.byArtist === 'object' ? parsed.byArtist : {},
          };
        }
      }
    } catch {}
    return { totalSeconds: 0, byArtist: {} };
  });
  const [mobileView, setMobileView] = useState<'player' | 'lyrics' | 'queue' | 'sidebar'>('player');
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [, setCacheTick] = useState(0);
  const [manualQueue, setManualQueue] = useState<BackendRadioheadTrack[]>(() => {
    try {
      const snap = loadAccountDataSnapshot(authUser.email);
      if (snap && Array.isArray(snap.manualQueue) && snap.manualQueue.length > 0) {
        return snap.manualQueue.map(refreshTrack);
      }
      const saved = localStorage.getItem(kQueue);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.map(refreshTrack);
      }
      if (snap && Array.isArray(snap.manualQueue)) return snap.manualQueue;
    } catch {}
    return [];
  });
  // The playlist, album or mix that is playing. Empty = similar songs follow by themselves.
  const [playList, setPlayList] = useState<PlayList>(() => ({ ...NO_LIST, section: localStorage.getItem(kPlaySection) || '' }));
  const [listAnchor, setListAnchor] = useState<BackendRadioheadTrack | null>(null);
  // The song that came from the listener's own queue, while it plays
  const [queuedTrack, setQueuedTrack] = useState<BackendRadioheadTrack | null>(null);
  const [shuffledList, setShuffledList] = useState<BackendRadioheadTrack[]>([]);
  // Which playlist the edit sheet is for: Favorites, a user playlist, or a new one
  const [playlistEditor, setPlaylistEditor] = useState<
    { kind: 'favorites' } | { kind: 'playlist'; id: string } | { kind: 'new' } | null
  >(null);
  const [isAddArtistModalOpen, setIsAddArtistModalOpen] = useState(false);
  const normalizePinnedList = (list: any[]): PinnedServerItem[] =>
    list.map((item) => {
      if (typeof item === 'string') {
        const found = CATALOG_ALBUMS.find((c) => c.id === item);
        return (
          found || {
            id: item,
            name: item,
            artist: item,
            albumTitle: '',
            imageUrl: '', // looked up below (repairServerImage)
            type: 'artist',
          }
        );
      }
      const catalog = !isValidImageUrl(item?.imageUrl) && CATALOG_ALBUMS.find((c) => c.id === item?.id);
      return catalog ? { ...item, imageUrl: catalog.imageUrl } : item;
    });

  const [pinnedServers, setPinnedServers] = useState<PinnedServerItem[]>(() => {
    try {
      const snap = loadAccountDataSnapshot(authUser.email);
      const savedRaw = localStorage.getItem(kPinned);
      const fromKey = savedRaw ? JSON.parse(savedRaw) : null;

      if (snap && Array.isArray(snap.pinnedServers) && snap.pinnedServers.length > 0) {
        return normalizePinnedList(snap.pinnedServers);
      }
      if (Array.isArray(fromKey) && fromKey.length > 0) {
        return normalizePinnedList(fromKey);
      }
      if (snap && Array.isArray(snap.pinnedServers)) {
        return normalizePinnedList(snap.pinnedServers);
      }
    } catch {}
    return [];
  });

  const pinnedServersRef = useRef(pinnedServers);
  pinnedServersRef.current = pinnedServers;

  // Track whether user has mutated account data and whether async vault hydration finished
  const isVaultHydratedRef = useRef<boolean>(false);
  const didUserMutateRef = useRef<boolean>(false);

  const handleTogglePinServer = useCallback((server: PinnedServerItem) => {
    didUserMutateRef.current = true;
    const save = (next: PinnedServerItem[]) => {
      safeLocalSet(kPinned, JSON.stringify(next));
      return next;
    };
    const at = pinnedServers.findIndex((s) => s.id === server.id);
    if (at === -1) {
      setPinnedServers((prev) => save([...prev.filter((s) => s.id !== server.id), server]));
      toast(`Saved ${server.name} to your artists`);
      return;
    }
    const removed = pinnedServers[at];
    setPinnedServers((prev) => save(prev.filter((s) => s.id !== server.id)));
    toast(`Removed ${server.name} from your artists`, {
      tone: 'info',
      action: {
        label: 'Undo',
        onClick: () => setPinnedServers((prev) => (prev.some((s) => s.id === removed.id) ? prev : save([...prev.slice(0, at), removed, ...prev.slice(at)]))),
      },
    });
  }, [kPinned, pinnedServers]);

  const handlePinServerIfNeeded = useCallback((server: PinnedServerItem) => {
    didUserMutateRef.current = true;
    setPinnedServers((prev) => {
      if (prev.some((s) => s.id === server.id)) return prev;
      const next = [...prev, server];
      safeLocalSet(kPinned, JSON.stringify(next));
      return next;
    });
  }, [kPinned]);

  const repairServerImage = useCallback((serverId: string, newImageUrl?: string) => {
    if (!newImageUrl || !isValidImageUrl(newImageUrl)) return;
    setPinnedServers((prev) => {
      let changed = false;
      const next = prev.map((s) => {
        if (s.id === serverId && !isValidImageUrl(s.imageUrl)) {
          changed = true;
          return { ...s, imageUrl: newImageUrl };
        }
        return s;
      });
      if (changed) {
        didUserMutateRef.current = true;
        safeLocalSet(kPinned, JSON.stringify(next));
      }
      return changed ? next : prev;
    });
    setCurrentAlbumEntity((prev) => {
      if (prev && prev.id === serverId && !isValidImageUrl(prev.imageUrl)) {
        const updated = { ...prev, imageUrl: newImageUrl };
        safeLocalSet(kActiveEntity, JSON.stringify(updated));
        return updated;
      }
      return prev;
    });
  }, [kPinned, kActiveEntity]);

  // Songs of the last 8 opened artists/albums (the API answers themselves are cached in musicApi)
  const [onlineAlbumTracks, setOnlineAlbumTracks] = useState<Record<string, BackendRadioheadTrack[]>>({});
  const [isLoadingOnlineAlbum, setIsLoadingOnlineAlbum] = useState<boolean>(false);
  const [hasOnlineAlbumError, setHasOnlineAlbumError] = useState<boolean>(false);
  const [onlineAlbumAttempt, setOnlineAlbumAttempt] = useState(0);
  useEffect(() => {
    try {
      localStorage.removeItem('kasatune_online_tracks_cache_v3');
      sessionStorage.removeItem('kasatune_online_tracks_cache_v3');
    } catch {}
  }, []);

  const updateOnlineAlbumTracks = useCallback((key: string, songs: BackendRadioheadTrack[]) => {
    setOnlineAlbumTracks(({ [key]: _old, ...rest }) => Object.fromEntries([...Object.entries(rest).slice(-7), [key, songs]]));
  }, []);

  // Automatically repair any pinned artist with missing/blank silhouette artwork on mount or pin add
  const repairedIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const missing = pinnedServers.filter((s) => !isValidImageUrl(s.imageUrl) && !repairedIdsRef.current.has(s.id));
    if (missing.length === 0) return;
    missing.forEach(async (srv) => {
      repairedIdsRef.current.add(srv.id);
      const cachedSongs = onlineAlbumTracks[srv.id];
      if (cachedSongs?.[0]?.coverUrl && isValidImageUrl(cachedSongs[0].coverUrl)) {
        repairServerImage(srv.id, cachedSongs[0].coverUrl);
        return;
      }
      try {
        const artists = await searchLiveArtists(srv.artist || srv.name);
        const match = artists.find((a) => isValidImageUrl(a.imageUrl) && sameArtist(a.name, srv.artist || srv.name));
        if (match?.imageUrl) {
          repairServerImage(srv.id, match.imageUrl);
          return;
        }
        const tracksRes = await fetchArtistTracks(srv.artist || srv.name);
        if (tracksRes?.[0]?.coverUrl && isValidImageUrl(tracksRes[0].coverUrl)) {
          repairServerImage(srv.id, tracksRes[0].coverUrl);
        }
      } catch {}
    });
  }, [pinnedServers, onlineAlbumTracks, repairServerImage]);

  // Real-time Global Online Music Scraper / Search Engine
  useEffect(() => {
    const query = searchFilter.trim();
    setHasLiveError(false);
    if (!query || query.length < 2) {
      setLiveTracks([]);
      setIsLoadingLive(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingLive(true);

    const timeoutId = setTimeout(async () => {
      try {
        const results = await searchLiveMusic(query, 50, controller.signal);
        if (controller.signal.aborted) return;
        setLiveTracks(results);
      } catch {
        if (controller.signal.aborted) return;
        setLiveTracks([]);
        setHasLiveError(true);
      } finally {
        if (!controller.signal.aborted) setIsLoadingLive(false);
      }
    }, 350);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchFilter, liveAttempt]);

  // Always land on Beranda ('home') on fresh open, tab reopen, or after login/logout
  const [activeAlbum, setActiveAlbum] = useState<AlbumFilterType>('home');

  // Lightweight routing: /settings is a real page (deep-linkable, Back button works)
  const [page, setPage] = useState<'app' | 'settings'>(() =>
    isSettingsPath() ? 'settings' : 'app'
  );
  useEffect(() => {
    const onPop = () => setPage(isSettingsPath() ? 'settings' : 'app');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const openSettings = useCallback(() => {
    if (!isSettingsPath()) {
      window.history.pushState({ kasatuneSettings: true }, '', '/settings');
    }
    setMobileView('player');
    setRightPanelMode(null);
    setIsLyricsExpanded(false);
    setPage('settings');
  }, []);
  const closeSettings = useCallback(() => {
    if (window.history.state?.kasatuneSettings) {
      window.history.back();
    } else {
      window.history.replaceState(null, '', '/');
      setPage('app');
    }
  }, []);
  const leaveSettings = useCallback(() => {
    if (!isSettingsPath()) return;
    window.history.replaceState(null, '', '/');
    setPage('app');
  }, []);
  const leaveSettingsRef = useRef(leaveSettings);

  const [isFriendSyncConnected, setIsFriendSyncConnected] = useState<boolean>(false);

  // Current active Album / Artist Entity showcased on the main stage (reset to null on Beranda default)
  const [currentAlbumEntity, setCurrentAlbumEntity] = useState<PinnedServerItem | null>(null);

  // 1. Spotify PKCE Auth
  const {
    isAuthenticated,
    clientId,
    setClientId,
    login,
    logout,
  } = useSpotifyAuth();

  // 2. Discography & Music Sync (scoped per logged-in account)
  const {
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
  } = useMusicSync(authUser.email);
  const { recentTracks, addRecentTrack } = useRecentTracks(authUser.email);

  // 2.1 User Custom Playlist & Liked Songs Hub (scoped per logged-in account)
  const {
    playlist: customPlaylist,
    likedTracks,
    likedTrackIds,
    isLiked,
    toggleLike: rawToggleLike,
    updatePlaylist: rawUpdatePlaylist,
    hydratePlaylist,
  } = useCustomPlaylist(tracks, authUser.email);

  const toggleLike = useCallback(
    (track: BackendRadioheadTrack) => {
      didUserMutateRef.current = true;
      rawToggleLike(track);
    },
    [rawToggleLike]
  );

  // 2.2 User playlists (separate from Favorites)
  const markUserMutation = useCallback(() => {
    didUserMutateRef.current = true;
  }, []);
  const {
    playlists,
    createPlaylist,
    updatePlaylistDetails,
    deletePlaylist,
    addTrack: addTrackToPlaylist,
    removeTrack: removeTrackFromPlaylist,
    hydratePlaylists,
  } = usePlaylists(authUser.email, markUserMutation);

  const updateFavoritesDetails = useCallback(
    (updates: { name: string; description?: string; coverUrl?: string }) => {
      didUserMutateRef.current = true;
      rawUpdatePlaylist(updates);
    },
    [rawUpdatePlaylist]
  );

  // Hydrate account data from IndexedDB & Server Vault on mount (survives refresh, cache clear & relogin!)
  useEffect(() => {
    let active = true;
    hydrateAccountDataSnapshot(authUser.email)
      .then((vault) => {
        if (!active) return;
        if (vault && !didUserMutateRef.current) {
          if (Array.isArray(vault.pinnedServers) && vault.pinnedServers.length > 0) {
            setPinnedServers((prev) => {
              if (prev.length > 0) return prev;
              const normalized = normalizePinnedList(vault.pinnedServers);
              safeLocalSet(kPinned, JSON.stringify(normalized));
              return normalized;
            });
          }
          if (Array.isArray(vault.manualQueue) && vault.manualQueue.length > 0) {
            setManualQueue((prev) => {
              if (prev.length > 0) return prev;
              const queue = vault.manualQueue.map(refreshTrack);
              safeLocalSet(kQueue, JSON.stringify(queue));
              return queue;
            });
          }
          if (Array.isArray(vault.playlists) && vault.playlists.length > 0) {
            hydratePlaylists(vault.playlists);
          }
          if (vault.customPlaylist && Array.isArray(vault.customPlaylist.likedTrackIds)) {
            const localLikedCount = customPlaylist.likedTrackIds.length;
            const vaultLikedCount = vault.customPlaylist.likedTrackIds.length;
            if (vaultLikedCount > 0 && localLikedCount === 0) {
              hydratePlaylist(vault.customPlaylist);
            }
          }
        }
      })
      .finally(() => {
        if (active) {
          isVaultHydratedRef.current = true;
        }
      });
    return () => {
      active = false;
    };
  }, [authUser.email]);

  // Persist per-account pinned artists, favorites playlist & queue automatically
  // Guarded so mount never overwrites IndexedDB/server vault before hydration finishes
  useEffect(() => {
    if (!isVaultHydratedRef.current && !didUserMutateRef.current) return;
    safeLocalSet(kPinned, JSON.stringify(pinnedServers));
    safeLocalSet(kQueue, JSON.stringify(manualQueue.slice(0, 100)));
    saveAccountDataSnapshot(authUser.email, {
      pinnedServers,
      manualQueue: manualQueue.slice(0, 100),
      customPlaylist,
      playlists,
      activeAlbum,
      currentAlbumEntity,
      updatedAt: Date.now(),
    });
  }, [authUser.email, pinnedServers, manualQueue, customPlaylist, playlists, activeAlbum, currentAlbumEntity, kPinned, kQueue]);

  // Flush account snapshot right before logging out so relogin always restores everything
  const flushAndLogout = useCallback(() => {
    safeLocalSet(kPinned, JSON.stringify(pinnedServers));
    safeLocalSet(kQueue, JSON.stringify(manualQueue.slice(0, 100)));
    saveAccountDataSnapshot(authUser.email, {
      pinnedServers,
      manualQueue: manualQueue.slice(0, 100),
      customPlaylist,
      playlists,
      activeAlbum,
      currentAlbumEntity,
      updatedAt: Date.now(),
    });
    onAccountLogout();
  }, [authUser.email, pinnedServers, manualQueue, customPlaylist, playlists, activeAlbum, currentAlbumEntity, kPinned, kQueue, onAccountLogout]);

  // 3. Dynamic Color Extraction from Album Art via ColorThief
  const albumColors = useAlbumColor(activeTrack.coverUrl);

  const audioErrorFallbackIdRef = useRef<string>('');
  const activeTrackRef = useRef(activeTrack);
  useEffect(() => {
    activeTrackRef.current = activeTrack;
  }, [activeTrack]);

  // 4. Audio engine (single <audio> element + YouTube fallback)
  const {
    isPlaying,
    isBuffering,
    duration: audioDurationSec,
    volume,
    setVolume,
    play,
    pause,
    togglePlay,
    seekToSeconds,
    loadTrack,
  } = useAudioEngine({
    accountEmail: authUser.email,
    onEnded: () => {
      if (isFriendMode) return;
      if (isRepeat) {
        seekToSeconds(0);
        void play();
      } else {
        handleNextTrack();
      }
    },
    onAudioError: () => {
      // A bundled/local file failed: retry once through the stream resolver
      if (DEMO) return;
      const cur = activeTrackRef.current;
      if (!cur) return;
      const fallbackUrl = buildStreamUrl(cur.artist, cur.title, cur.durationMs);
      if (audioErrorFallbackIdRef.current !== cur.id && resolvePlayableUrl(cur) !== fallbackUrl) {
        audioErrorFallbackIdRef.current = cur.id;
        loadTrack(fallbackUrl, trackDurationSec(cur), true);
        return;
      }
      if (navigator.onLine) {
        toast(`Couldn’t play “${cur.title}”`, { tone: 'error', duration: 8000, action: { label: 'Next song', onClick: () => handleNextTrack() } });
      } else {
        toast('You’re offline and this song isn’t saved on your device', {
          tone: 'offline',
          duration: 8000,
          action: { label: 'Try again', onClick: () => playTrack(cur) },
        });
      }
    },
  });

  /** Select a song and load its audio. `exact` = Live Sync picked this very version. */
  const playTrack = useCallback(
    (raw: BackendRadioheadTrack, autoPlay: boolean = true, atSec: number = 0, exact: boolean = false) => {
      if (!exact && isFriendModeRef.current) {
        // Choosing your own song ends Live Sync, otherwise it would pull you back
        setIsFriendSyncConnected(false);
        safeLocalSet(kFriendConn, 'false');
        toast('Live Sync is off while you play your own songs', { tone: 'info' });
      }
      audioErrorFallbackIdRef.current = '';
      const track = selectTrack(raw, exact);
      loadTrack(resolvePlayableUrl(track), trackDurationSec(track), autoPlay, atSec);
    },
    [selectTrack, loadTrack, kFriendConn]
  );

  // Synced lines only fit one recording: use the length of the audio that really plays
  useEffect(() => {
    if (audioDurationSec > 0) matchLyricsToAudio(audioDurationSec * 1000);
  }, [audioDurationSec, activeTrack.id, matchLyricsToAudio]);

  // Listening time: counted every second while a song plays, shown every 10 seconds
  const listeningRef = useRef(listeningStats);
  useEffect(() => {
    if (!isPlaying) return;
    const persist = () => safeLocalSet(kListeningStats, JSON.stringify(listeningRef.current));
    const interval = setInterval(() => {
      const artistKey = (activeTrackRef.current?.artist || '').trim().toLowerCase();
      const { totalSeconds, byArtist } = listeningRef.current;
      listeningRef.current = {
        totalSeconds: totalSeconds + 1,
        byArtist: artistKey ? { ...byArtist, [artistKey]: (byArtist[artistKey] || 0) + 1 } : byArtist,
      };
      if (totalSeconds % 5 === 0) persist();
      if (totalSeconds % 10 === 0) setListeningStats(listeningRef.current);
    }, 1000);
    return () => {
      clearInterval(interval);
      persist();
      setListeningStats(listeningRef.current);
    };
  }, [isPlaying, kListeningStats]);

  // "Jump back in": songs that played for at least a few seconds
  useEffect(() => {
    if (!isPlaying) return;
    const id = setTimeout(() => addRecentTrack(activeTrack), 5000);
    return () => clearTimeout(id);
  }, [isPlaying, activeTrack, addRecentTrack]);

  useEffect(() => {
    const goneOffline = () => toast('You’re offline. Songs saved on this device still play.', { tone: 'offline', duration: 6000 });
    window.addEventListener('offline', goneOffline);
    // The other pages are fetched once the app is idle, so opening them is instant
    const id = setTimeout(() => {
      loadExplore().catch(() => {});
      loadSettings().catch(() => {});
    }, 4000);
    return () => {
      window.removeEventListener('offline', goneOffline);
      clearTimeout(id);
    };
  }, []);

  // 5. Real-Time Friend Spotify Detection & Playtime Sync Hub
  const {
    playbackState: friendPlayback,
    isLoading: isLoadingFriend,
    isConnecting: isConnectingFriend,
    discordUserId,
    setDiscordUserId,
    friendsLiveMap,
    connectSpotify: connectFriendSpotify,
    fetchNowPlaying: refetchFriendSpotify,
  } = useFriendSpotify(isFriendSyncConnected || activeAlbum === 'friend');
  const isFriendMode = isFriendSyncConnected && activeAlbum === 'friend';
  const isFriendModeRef = useRef(isFriendMode);
  isFriendModeRef.current = isFriendMode;

  // Reopen with the last song at the position where it stopped
  const hasRestoredSavedTrackRef = useRef(false);
  useEffect(() => {
    if (hasRestoredSavedTrackRef.current) return;
    hasRestoredSavedTrackRef.current = true;
    if (!localStorage.getItem(kSavedTrack)) return;
    playTrack(activeTrackRef.current, false, parseFloat(localStorage.getItem(kSavedPlaytime) || '') || 0);
  }, [playTrack, kSavedTrack, kSavedPlaytime]);

  // Safe Track Matcher: Prioritizes full studio recordings from library, preventing accidental cross-artist matches
  const resolveTargetTrack = useCallback((friendTrack: FriendTrack, tracksList: BackendRadioheadTrack[]): BackendRadioheadTrack => {
    const matched = tracksList.find((t) => isSameTrack(t, friendTrack));

    // Another version of the song would drift away from the friend's position
    const isSameLength =
      matched && (!matched.durationMs || !friendTrack.durationMs || Math.abs(matched.durationMs - friendTrack.durationMs) <= 4000);
    if (matched && isSameLength) return matched;

    return {
      id: friendTrack.id,
      title: friendTrack.title,
      artist: friendTrack.artist,
      album: friendTrack.album,
      year: 0,
      coverUrl: friendTrack.coverUrl || '',
      previewUrl: buildStreamUrl(friendTrack.artist.split(';')[0].trim(), friendTrack.title, friendTrack.durationMs),
      durationMs: friendTrack.durationMs || 0,
      syncedLyrics: friendTrack.syncedLyrics,
      spotifyUrl: friendTrack.spotifyUrl || '',
    };
  }, []);

  // Live Sync: follow the friend's song, play/pause and position
  const friendTrack = friendPlayback?.track || null;
  const friendIsPlaying = Boolean(friendPlayback?.isPlaying);
  const friendTrackKey = friendTrack ? `${friendTrack.id || ''}:${friendTrack.artist}-${friendTrack.title}`.toLowerCase() : '';
  const syncedFriendTrackKeyRef = useRef<string>('');
  const playbackRef = useRef({ isPlaying, durationSec: audioDurationSec });
  playbackRef.current = { isPlaying, durationSec: audioDurationSec };

  useEffect(() => {
    if (!isFriendMode || !friendTrack) {
      syncedFriendTrackKeyRef.current = '';
      return;
    }
    if (syncedFriendTrackKeyRef.current !== friendTrackKey) {
      syncedFriendTrackKeyRef.current = friendTrackKey;
      playTrack(resolveTargetTrack(friendTrack, tracks), friendIsPlaying, friendClock.get() / 1000, true);
      return;
    }
    if (friendIsPlaying) {
      const { durationSec } = playbackRef.current;
      const hasEnded = durationSec > 0 && audioClock.get() >= durationSec - 0.5;
      if (!hasEnded) void play();
    } else {
      pause();
    }
    // The friend's track object is new on every update; its key says when the song changed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFriendMode, friendTrackKey, friendIsPlaying]);

  // Drift correction, at most every few seconds so buffering doesn't cause a seek storm
  useEffect(() => {
    if (!isFriendMode || !friendTrackKey) return;
    let lastSeek = Date.now();
    const id = setInterval(() => {
      const friendSec = friendClock.get() / 1000;
      const drift = Math.abs(audioClock.get() - friendSec);
      const { isPlaying: ownPlaying, durationSec } = playbackRef.current;
      const sinceSeek = Date.now() - lastSeek;
      const isOff = friendIsPlaying
        ? ownPlaying && durationSec >= 45 && friendSec < durationSec - 1 && drift > 1.2 && sinceSeek > 3500
        : drift > 0.1 && sinceSeek > 500;
      if (!isOff) return;
      lastSeek = Date.now();
      seekToSeconds(friendSec);
    }, 500);
    return () => clearInterval(id);
  }, [isFriendMode, friendTrackKey, friendIsPlaying, seekToSeconds]);

  // The position that the player and the lyrics show
  const followsFriendClock = isFriendMode && Boolean(friendTrackKey);
  useEffect(() => {
    const update = () => {
      const own = audioClock.get() * 1000;
      const friendMs = friendClock.get();
      const useOwn = !followsFriendClock || (playbackRef.current.isPlaying && own > 0 && Math.abs(own - friendMs) < 2500);
      displayClock.set(useOwn ? own : friendMs);
    };
    update();
    const stopAudio = audioClock.subscribe(update);
    const stopFriend = followsFriendClock ? friendClock.subscribe(update) : undefined;
    return () => {
      stopAudio();
      stopFriend?.();
    };
  }, [followsFriendClock]);

  // Charts, new albums, artists and genres for Home and Explore
  const loadHomeFeed = useCallback(async (forceRefresh: boolean = false) => {
    setIsLoadingHome(true);
    setHasHomeError(false);
    try {
      const data = await fetchHomeDiscovery(forceRefresh);
      setHomeDiscovery(data);
      // For a fresh account with no saved track yet, prepare the #1 global hit instead of any legacy default
      if (!forceRefresh && !localStorage.getItem(kSavedTrack) && data.topGlobal.length > 0) {
        playTrack(data.topGlobal[0], false);
      }
    } catch {
      setHasHomeError(true);
      if (forceRefresh) {
        toast('Couldn’t refresh the charts', { tone: 'error', action: { label: 'Try again', onClick: () => void loadHomeFeed(true) } });
      }
    } finally {
      setIsLoadingHome(false);
    }
  }, [kSavedTrack, playTrack]);

  useEffect(() => {
    void loadHomeFeed(false);
  }, [loadHomeFeed]);

  // Back online: fetch what failed meanwhile
  useEffect(() => {
    const backOnline = () => {
      toast('You’re back online');
      if (hasHomeError) void loadHomeFeed(false);
      if (hasOnlineAlbumError) setOnlineAlbumAttempt((n) => n + 1);
      if (lyrics.status === 'error') retryLyrics();
    };
    window.addEventListener('online', backOnline);
    return () => window.removeEventListener('online', backOnline);
  }, [hasHomeError, hasOnlineAlbumError, lyrics.status, loadHomeFeed, retryLyrics]);

  // Filter tracks based on active stage (Home, Favorites, Artist, or Local Library)
  const displayTracks = useMemo(() => {
    if (activeAlbum === 'home' || activeAlbum === 'explore') return [];
    if (DEMO && activeAlbum === 'friend') {
      // The demo friend's playlist, their current song first
      return [DEMO_FRIEND_TRACK, ...DEMO_PLAYLISTS[0].tracks.filter((t) => t.id !== DEMO_FRIEND_TRACK.id)];
    }
    if (activeAlbum === 'favorites') {
      return likedTracks;
    }
    const openPlaylistId = playlistIdFromSection(activeAlbum);
    if (openPlaylistId) {
      return playlists.find((p) => p.id === openPlaylistId)?.tracks || [];
    }
    if (activeAlbum === 'playlists' || activeAlbum === 'artists') return [];
    if (onlineAlbumTracks[activeAlbum] && onlineAlbumTracks[activeAlbum].length > 0) {
      return onlineAlbumTracks[activeAlbum];
    }

    return tracks.filter((t) => matchesAlbumFilter(t, activeAlbum, likedTrackIds));
  }, [tracks, activeAlbum, likedTracks, likedTrackIds, onlineAlbumTracks, playlists]);

  // A new list, or turning shuffle on: one random order that stays until the list ends
  useEffect(() => {
    if (!isShuffle || playList.tracks.length === 0) return setShuffledList([]);
    const now = activeTrackRef.current;
    const pool = playList.tracks.filter((t) => !isSameTrack(t, now));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setShuffledList([...playList.tracks.filter((t) => isSameTrack(t, now)), ...pool]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShuffle, playList.id, playList.tracks.length > 0]);

  // Songs added to or removed from the playing list count at once (also restores it after a reload)
  useEffect(() => {
    if (playList.section && playList.section === activeAlbum && displayTracks.length > 0) {
      setPlayList((prev) => (prev.section === activeAlbum && prev.tracks !== displayTracks ? { ...prev, tracks: displayTracks } : prev));
    }
  }, [playList.section, activeAlbum, displayTracks]);

  const listOrder = useMemo(() => {
    if (!isShuffle || shuffledList.length === 0) return playList.tracks;
    const inList = new Set(playList.tracks.map((t) => t.id));
    const inOrder = new Set(shuffledList.map((t) => t.id));
    return [...shuffledList.filter((t) => inList.has(t.id)), ...playList.tracks.filter((t) => !inOrder.has(t.id))];
  }, [isShuffle, shuffledList, playList.tracks]);

  // Where we are in the list; a queued song in between does not lose the place
  const isQueuedSong = isSameTrack(queuedTrack, activeTrack);
  useEffect(() => {
    if (!isQueuedSong && indexOfTrack(playList.tracks, activeTrack) >= 0) setListAnchor(activeTrack);
  }, [playList.tracks, activeTrack, isQueuedSong]);
  const listPosition = useMemo(() => {
    const here = isQueuedSong ? -1 : indexOfTrack(listOrder, activeTrack);
    return here >= 0 || !listAnchor ? here : indexOfTrack(listOrder, listAnchor);
  }, [listOrder, activeTrack, listAnchor, isQueuedSong]);
  const listRest = useMemo(() => (listPosition >= 0 ? listOrder.slice(listPosition + 1) : []), [listOrder, listPosition]);

  // Then songs of the same kind follow
  const {
    upNext: stationNext,
    start: startStation,
    nextTrack: nextStationTrack,
    previousTrack: previousStationTrack,
  } = useStation(activeTrack, !isFriendMode && listRest.length <= 1, recentTracks);

  const upcomingAutoTracks = useMemo(() => {
    const listed = new Set(playList.tracks.map(songKey));
    return [...listRest, ...stationNext.filter((t) => !listed.has(songKey(t)))];
  }, [listRest, stationNext, playList.tracks]);
  const upcomingLabel = listRest.length > 0 ? (isShuffle ? 'Next up (shuffled)' : 'Next up') : 'Similar songs';

  // Auto-fetch artist / album popular tracks on refresh or category load
  useEffect(() => {
    setIsLoadingOnlineAlbum(false);
    setHasOnlineAlbumError(false);
    if (!activeAlbum || isCollectionSection(activeAlbum) || onlineAlbumTracks[activeAlbum]) return;

    let isSubscribed = true;
    const entity =
      (currentAlbumEntity?.id === activeAlbum && currentAlbumEntity) ||
      CATALOG_ALBUMS.find((c) => c.id === activeAlbum) ||
      pinnedServersRef.current.find((s) => s.id === activeAlbum);
    const artist =
      entity?.artist ||
      (activeAlbum.startsWith('online-artist-') ? decodeURIComponent(activeAlbum.replace('online-artist-', '')) : activeAlbum);

    setIsLoadingOnlineAlbum(true);
    (async () => {
      try {
        const songs = entity?.collectionId ? await fetchAlbumTracks(entity.collectionId) : await fetchArtistTracks(artist, /^online-artist-dz-(\d+)$/.exec(activeAlbum)?.[1]);
        if (!isSubscribed) return;
        setIsLoadingOnlineAlbum(false);
        updateOnlineAlbumTracks(activeAlbum, songs);
        if (songs[0]) repairServerImage(activeAlbum, songs[0].coverUrl);
      } catch {
        if (!isSubscribed) return;
        setIsLoadingOnlineAlbum(false);
        setHasOnlineAlbumError(true);
      }
    })();
    return () => {
      isSubscribed = false;
    };
  }, [activeAlbum, currentAlbumEntity, onlineAlbumTracks, onlineAlbumAttempt, updateOnlineAlbumTracks, repairServerImage]);

  // Keep document tab title cleanly set to Kasatune
  useEffect(() => {
    if (activeTrack && activeTrack.title) {
      document.title = `${activeTrack.title} • ${activeTrack.artist} | Kasatune`;
    } else {
      document.title = 'Kasatune';
    }
  }, [activeTrack]);

  // Open a section, artist or album. This never starts playback: the listener picks a song.
  const handleSelectAlbum = useCallback(
    (album: AlbumFilterType | string, serverItem?: PinnedServerItem) => {
      setActiveAlbum(album as AlbumFilterType);
      safeLocalSet(kActiveAlbum, album);
      if (album === 'friend') {
        setIsFriendSyncConnected(true);
        safeLocalSet(kFriendConn, 'true');
      }

      const resolvedEntity: PinnedServerItem | null = serverItem || CATALOG_ALBUMS.find((c) => c.id === (album === 'vender' ? 'vander' : album)) || null;
      setCurrentAlbumEntity(resolvedEntity);
      try {
        if (resolvedEntity) {
          safeLocalSet(kActiveEntity, JSON.stringify(resolvedEntity));
        } else {
          localStorage.removeItem(kActiveEntity);
        }
      } catch {}

    },
    [kActiveAlbum, kActiveEntity, kFriendConn]
  );

  // Live Sync on/off. The sync effects above load the friend's song and follow it.
  const handleConnectFriendSpotify = useCallback(() => handleSelectAlbum('friend'), [handleSelectAlbum]);
  const handleSwitchToMyMusic = useCallback(() => {
    setIsFriendSyncConnected(false);
    safeLocalSet(kFriendConn, 'false');
    handleSelectAlbum('home');
  }, [handleSelectAlbum, kFriendConn]);
  const handleToggleFriendSync = isFriendSyncConnected ? handleSwitchToMyMusic : handleConnectFriendSpotify;
  const handleSetDiscordUserId = useCallback(
    (id: string) => {
      syncedFriendTrackKeyRef.current = '';
      setDiscordUserId(id);
      safeLocalSet(kDiscordId, id);
      handleConnectFriendSpotify();
    },
    [setDiscordUserId, kDiscordId, handleConnectFriendSpotify]
  );

  // Navigate cleanly to an Artist's album & discography page when clicking their name
  const handleOpenArtistPage = useCallback(
    (rawArtistName: string, fallbackTrack?: BackendRadioheadTrack) => {
      const cleanName = (rawArtistName || '').trim();
      if (!cleanName) return;

      // Another artist with the same name as one of ours: the song tells who is meant
      const song = fallbackTrack && refreshTrack(fallbackTrack);
      if (!DEMO && song && hasNamesake(cleanName) && !LIBRARY_TRACKS.some((t) => t.previewUrl === song.previewUrl)) {
        const name = mainArtist(cleanName);
        fetchArtistIdOf(name, song.title)
          .catch(() => null)
          .then((id) => {
            if (!id) return handleOpenArtistPage(name);
            const page = `online-artist-dz-${id}`;
            handleSelectAlbum(page, { id: page, name, artist: name, albumTitle: '', imageUrl: song.coverUrl, type: 'artist' });
            setMobileView('player');
            setIsLyricsExpanded(false);
            leaveSettingsRef.current();
          });
        return;
      }

      // Songs can credit several artists: a known page for the whole line wins, then the main artist's
      const findPage = (list: PinnedServerItem[], name: string) =>
        list.find((s) => s.type !== 'album' && (squash(s.artist) === squash(name) || squash(s.name) === squash(name)));
      const matchedPinned = findPage(pinnedServers, cleanName);
      const matchedCatalog =
        findPage(CATALOG_ALBUMS, cleanName) || CATALOG_ALBUMS.find((c) => c.type !== 'album' && sameArtist(c.artist, mainArtist(cleanName)));
      const demoArtist = DEMO ? demoArtistByName(cleanName) : null;

      const targetAlbumId =
        matchedPinned?.id ||
        demoArtist?.id ||
        matchedCatalog?.id ||
        `online-artist-${encodeURIComponent(cleanName)}`;

      const resolvedEntity: PinnedServerItem =
        matchedPinned ||
        (demoArtist ? demoPinnedItem(demoArtist) : null) ||
        matchedCatalog || {
          id: targetAlbumId,
          name: cleanName,
          artist: cleanName,
          albumTitle: '',
          imageUrl: fallbackTrack?.coverUrl || '',
          type: 'artist',
        };

      setActiveAlbum(targetAlbumId as AlbumFilterType);
      setCurrentAlbumEntity(resolvedEntity);
      setMobileView('player');
      setIsLyricsExpanded(false);
      leaveSettingsRef.current();
      try {
        safeLocalSet(kActiveAlbum, targetAlbumId);
        safeLocalSet(kActiveEntity, JSON.stringify(resolvedEntity));
      } catch {}
    },
    [pinnedServers, kActiveAlbum, kActiveEntity, handleSelectAlbum]
  );

  // Synchronous Track Change Handler: Guarantees audio & lyrics stay 100% in sync, AUTOPLAYS, and opens Now Playing drawer
  const handleSelectTrack = useCallback((track: BackendRadioheadTrack, list?: Omit<PlayList, 'id'>) => {

    // On mobile, auto-navigate to player stage; on desktop, immediately pop open the Now Playing side drawer
    setMobileView('player');
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setIsLyricsExpanded(false);
      setRightPanelMode('nowplaying');
    }

    if (isSameTrack(track, activeTrack)) {
      togglePlay();
    } else {
      setQueuedTrack(null);
      setPlayList({ ...(list || NO_LIST), id: Date.now() });
      safeLocalSet(kPlaySection, list?.section || '');
      setListAnchor(list ? track : null);
      startStation(track);
      playTrack(track);
    }
  }, [activeTrack, togglePlay, playTrack, startStation, kPlaySection]);

  // Songs this listener saved or played: search always finds them
  const ownTracks = useMemo(
    () => [...likedTracks, ...recentTracks, ...playlists.flatMap((p) => p.tracks), ...manualQueue],
    [likedTracks, recentTracks, playlists, manualQueue]
  );

  // From a playlist, album or artist page: that page keeps playing in its order
  const handleSelectFromPage = useCallback(
    (track: BackendRadioheadTrack) =>
      handleSelectTrack(track, indexOfTrack(displayTracks, track) >= 0 ? { section: activeAlbum, tracks: displayTracks } : undefined),
    [handleSelectTrack, displayTracks, activeAlbum]
  );

  // Persist manual queue & subscribe to RAM audio cache updates
  const updateManualQueue = useCallback(
    (updater: (prev: BackendRadioheadTrack[]) => BackendRadioheadTrack[]) => {
      didUserMutateRef.current = true;
      setManualQueue((prev) => {
        const next = updater(prev);
        safeLocalSet(kQueue, JSON.stringify(next.slice(0, 100)));
        return next;
      });
    },
    [kQueue]
  );

  useEffect(() => {
    return subscribeMediaCache(() => setCacheTick((n) => n + 1));
  }, []);


  const handleAddToQueue = useCallback(
    (track: BackendRadioheadTrack) => {
      updateManualQueue((prev) => [...prev, track]);
      toast(`Added “${track.title}” to the queue`);
      warmTrack(track);
    },
    [updateManualQueue]
  );

  const handleRemoveQueuedTrack = useCallback(
    (index: number) => {
      updateManualQueue((prev) => prev.filter((_, i) => i !== index));
    },
    [updateManualQueue]
  );

  const handleMoveQueuedTrack = useCallback(
    (fromIndex: number, toIndex: number) => {
      updateManualQueue((prev) => {
        if (toIndex < 0 || toIndex >= prev.length || fromIndex === toIndex) return prev;
        const copy = [...prev];
        const [moved] = copy.splice(fromIndex, 1);
        copy.splice(toIndex, 0, moved);
        return copy;
      });
    },
    [updateManualQueue]
  );

  const handleClearQueue = useCallback(() => {
    const cleared = manualQueue;
    updateManualQueue(() => []);
    toast('Queue cleared', { tone: 'info', action: { label: 'Undo', onClick: () => updateManualQueue((prev) => [...cleared, ...prev]) } });
  }, [updateManualQueue, manualQueue]);

  // Background prefetch for what plays next (queue first, then shuffle/sequential):
  // - resolve the next few songs (tiny JSON, makes a skip start immediately)
  // - fully download only the very next one, to keep bandwidth and
  //   serverless invocations low when several people listen at once
  useEffect(() => {
    const targets: BackendRadioheadTrack[] = [];
    const seen = new Set<string>();
    const addCandidate = (t?: BackendRadioheadTrack) => {
      if (!t || isSameTrack(t, activeTrack)) return;
      const key = `${t.artist.toLowerCase()}::${t.title.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      targets.push(t);
    };
    manualQueue.slice(0, 3).forEach(addCandidate);
    upcomingAutoTracks.slice(0, 3).forEach(addCandidate);
    const toWarm = targets.slice(0, 3);
    if (toWarm.length === 0) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      for (const item of toWarm) {
        if (controller.signal.aborted) return;
        await warmTrack(item, controller.signal);
      }
      if (!controller.signal.aborted) {
        await prefetchAudioTrack(resolvePlayableUrl(refreshTrack(toWarm[0])), controller.signal);
      }
    }, 1500);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeTrack.id, manualQueue, upcomingAutoTracks]);

  const handlePlayQueuedTrack = useCallback(
    (index: number) => {
      const target = manualQueue[index];
      if (!target) return;
      updateManualQueue((prev) => prev.slice(index + 1));
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        setIsLyricsExpanded(false);
        setRightPanelMode('nowplaying');
      }
      setQueuedTrack(target);
      playTrack(target);
    },
    [manualQueue, updateManualQueue, playTrack]
  );

  const isTrackCached = useCallback((t: BackendRadioheadTrack) => {
    return isAudioInRamCache(resolvePlayableUrl(refreshTrack(t)));
  }, []);

  const handleNextTrack = useCallback(() => {
    // 1. The listener's own queue
    if (manualQueue.length > 0) {
      const nextQueued = manualQueue[0];
      updateManualQueue((prev) => prev.slice(1));
      setQueuedTrack(nextQueued);
      playTrack(nextQueued);
      return;
    }
    setQueuedTrack(null);
    // 2. The rest of the playlist, album or mix  3. Similar songs
    if (upcomingAutoTracks.length > 0) {
      playTrack(upcomingAutoTracks[0]);
      return;
    }
    const from = activeTrackRef.current;
    void nextStationTrack().then((next) => {
      if (next && activeTrackRef.current === from) playTrack(next);
    });
  }, [manualQueue, updateManualQueue, upcomingAutoTracks, nextStationTrack, playTrack]);

  const handlePrevTrack = useCallback(() => {
    const here = isQueuedSong ? -1 : indexOfTrack(listOrder, activeTrack);
    // Back from a queued song to the list song before it
    const fromQueue = isQueuedSong && listPosition >= 0 ? listOrder[listPosition] : previousStationTrack;
    const prevTrk = here > 0 ? listOrder[here - 1] : here < 0 ? fromQueue : null;
    // If track has been playing for more than 3 seconds, rewind to beginning
    if (audioClock.get() > 3 || !prevTrk) {
      seekToSeconds(0);
      return;
    }
    setQueuedTrack(null);
    playTrack(prevTrk);
  }, [listOrder, listPosition, isQueuedSong, previousStationTrack, activeTrack, seekToSeconds, playTrack]);

  // From "Next up": jump there and keep what follows
  const handleSelectUpcoming = useCallback(
    (track: BackendRadioheadTrack) => {
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        setIsLyricsExpanded(false);
        setRightPanelMode('nowplaying');
      }
      setQueuedTrack(null);
      playTrack(track);
    },
    [playTrack]
  );

  // Keyboard Shortcuts: Space (Play/Pause), ArrowRight (Next), ArrowLeft (Prev)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        return;
      }
      // Keys belong to an open dialog
      if (document.querySelector('.k-sheet[aria-modal="true"]')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleNextTrack();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handlePrevTrack();
      } else if (e.key === 'Escape') {
        setIsLyricsExpanded(false);
        setRightPanelMode(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, handleNextTrack, handlePrevTrack]);

  const openPlaylist = useCallback(
    (id: string) => {
      leaveSettingsRef.current();
      handleSelectAlbum(`${PLAYLIST_SECTION_PREFIX}${id}`);
      setMobileView('player');
    },
    [handleSelectAlbum]
  );

  const trackActions = useMemo<TrackActions>(
    () => ({
      playlists,
      addToPlaylist: (playlistId, track) => {
        addTrackToPlaylist(playlistId, track);
        const name = playlists.find((p) => p.id === playlistId)?.name || 'playlist';
        toast(`Added to ${name}`);
      },
      removeFromPlaylist: (playlistId, track) => {
        removeTrackFromPlaylist(playlistId, track.id);
        const name = playlists.find((p) => p.id === playlistId)?.name || 'playlist';
        toast(`Removed from ${name}`, { tone: 'info', action: { label: 'Undo', onClick: () => addTrackToPlaylist(playlistId, track) } });
      },
      createPlaylist: (name, firstTrack) => {
        const id = createPlaylist(name, firstTrack);
        toast(firstTrack ? `Created “${name.trim()}” with 1 song` : `Created “${name.trim()}”`);
        return id;
      },
      isLiked,
      toggleLike: (track) => {
        const wasLiked = isLiked(track.id);
        toggleLike(track);
        if (wasLiked) {
          toast('Removed from Liked Songs', { tone: 'info', action: { label: 'Undo', onClick: () => toggleLike(track) } });
        } else {
          toast('Added to Liked Songs');
        }
      },
      addToQueue: handleAddToQueue,
      openArtist: (artistName, track) => {
        leaveSettingsRef.current();
        handleOpenArtistPage(artistName, track);
      },
    }),
    [playlists, addTrackToPlaylist, removeTrackFromPlaylist, createPlaylist, isLiked, toggleLike, handleAddToQueue, handleOpenArtistPage]
  );

  const openPlaylistId = playlistIdFromSection(activeAlbum);
  const openPlaylistData = openPlaylistId ? playlists.find((p) => p.id === openPlaylistId) || null : null;
  const favoritesDisplayName =
    !customPlaylist.name || customPlaylist.name === 'Lagu Favorit Saya' || customPlaylist.name === 'Lagu Favorit' ? 'Liked Songs' : customPlaylist.name;
  const editingPlaylist =
    playlistEditor?.kind === 'playlist' ? playlists.find((p) => p.id === playlistEditor.id) || null : null;

  // A deleted (or unknown) playlist falls back to the playlist overview
  useEffect(() => {
    if (openPlaylistId && !openPlaylistData) {
      setActiveAlbum('playlists');
    }
  }, [openPlaylistId, openPlaylistData]);

  const handleSeekFromLyrics = (timeMs: number) => {
    seekToSeconds(timeMs / 1000);
  };

  const displayDurationMs =
    (isFriendMode && friendTrack?.durationMs) || (!DEMO && audioDurationSec > 0 ? audioDurationSec * 1000 : activeTrack.durationMs) || 0;

  const askLogout = () =>
    setConfirmRequest({
      title: 'Log out of Kasatune?',
      message: (
        <>
          You’re logged in as <strong className="font-semibold text-[var(--k-ink)] break-words">{authUser.name}</strong> ({authUser.email}). Your artists, liked songs and
          listening stats stay saved for next time.
        </>
      ),
      confirmLabel: 'Log out',
      onConfirm: () => {
        pause();
        flushAndLogout();
      },
    });

  const askDeletePlaylist = (id: string) => {
    const target = playlists.find((p) => p.id === id);
    if (!target) return;
    const count = target.tracks.length;
    setConfirmRequest({
      title: `Delete “${target.name}”?`,
      message: count > 0 ? `The playlist and its list of ${count} ${count === 1 ? 'song' : 'songs'} will be gone for good.` : 'This empty playlist will be gone for good.',
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: () => {
        deletePlaylist(id);
        handleSelectAlbum('playlists');
        toast(`Deleted “${target.name}”`, { tone: 'info' });
      },
    });
  };

  // ---- URL routes ---------------------------------------------------------
  const openExplore = useCallback(
    (q?: string, genre?: string) => {
      if (q !== undefined) setExploreQuery(q);
      if (genre !== undefined) setExploreGenre(genre);
      leaveSettingsRef.current();
      handleSelectAlbum('explore' as AlbumFilterType);
    },
    [handleSelectAlbum]
  );

  const openArtistItem = useCallback(
    (item: LiveAlbumItem | PinnedServerItem) => {
      const demoArtist = DEMO ? demoArtistById(item.id) || demoArtistByName(item.artist) : null;
      if (demoArtist) {
        handleSelectAlbum(demoArtist.id as AlbumFilterType, demoPinnedItem(demoArtist));
      } else {
        handleOpenArtistPage(item.artist || item.name);
      }
      setMobileView('player');
    },
    [handleSelectAlbum, handleOpenArtistPage]
  );

  const openAlbumItem = useCallback(
    (item: LiveAlbumItem | PinnedServerItem) => {
      const demoAlbum = DEMO ? demoAlbumById(item.collectionId ?? item.id) : null;
      const entity: PinnedServerItem = demoAlbum
        ? demoAlbumPinnedItem(demoAlbum)
        : {
            id: item.id.startsWith('online-') ? item.id : `online-album-${item.collectionId || item.id}`,
            name: item.name,
            artist: item.artist,
            albumTitle: item.albumTitle || item.name,
            year: item.year,
            imageUrl: item.imageUrl,
            collectionId: item.collectionId,
            trackCount: item.trackCount,
            type: 'album',
          };
      leaveSettingsRef.current();
      handleSelectAlbum(entity.id as AlbumFilterType, entity);
      setMobileView('player');
    },
    [handleSelectAlbum]
  );

  const [initialPlayerSheet] = useState(() => initialRouteRef.current.player || null);
  const routeAppliedRef = useRef(false);
  useEffect(() => {
    const r = initialRouteRef.current;
    const nth = <T,>(list: T[], id?: string): T | undefined => {
      const n = Number(id);
      return Number.isInteger(n) && n >= 1 && n <= list.length ? list[n - 1] : undefined;
    };
    (async () => {
      switch (r.kind) {
        case 'explore':
          openExplore(r.q || '', r.genre || '');
          break;
        case 'favorites':
        case 'playlists':
        case 'artists':
          handleSelectAlbum(r.kind as AlbumFilterType);
          break;
        case 'live':
          handleConnectFriendSpotify();
          break;
        case 'playlist': {
          const pl = DEMO ? nth(DEMO_PLAYLISTS, r.id) : undefined;
          openPlaylist(pl?.id || r.id || '');
          break;
        }
        case 'artist': {
          const id = r.id || '';
          const demoArtist = DEMO ? nth(DEMO_ARTISTS, id) || demoArtistById(id) || demoArtistByName(id) : null;
          const pinned = pinnedServers.find((p) => p.id === id);
          if (demoArtist) handleSelectAlbum(demoArtist.id as AlbumFilterType, demoPinnedItem(demoArtist));
          else if (pinned) handleSelectAlbum(pinned.id as AlbumFilterType, pinned);
          else if (CATALOG_ALBUMS.some((c) => c.id === id)) handleSelectAlbum(id as AlbumFilterType);
          else if (/^online-artist-dz-\d+$/.test(id)) {
            // An artist opened by id: the saved page has the name, otherwise the loaded songs give it
            let saved: PinnedServerItem | null = null;
            try {
              saved = JSON.parse(localStorage.getItem(kActiveEntity) || 'null');
            } catch {}
            handleSelectAlbum(id, saved?.id === id ? saved : { id, name: '', artist: '', albumTitle: '', imageUrl: '', type: 'artist' });
          } else handleOpenArtistPage(id.replace(/^online-artist-/, ''));
          break;
        }
        case 'album': {
          const id = r.id || '';
          const demoAlbum = DEMO ? nth(DEMO_ALBUMS, id) || demoAlbumById(id) : null;
          if (demoAlbum) {
            openAlbumItem(demoAlbumPinnedItem(demoAlbum));
          } else if (/^(dz)?\d+$/.test(id)) {
            const songs = await fetchAlbumTracks(id).catch(() => []);
            const first = songs[0];
            if (!first) toast('Couldn’t open this album', { tone: 'error' });
            if (first) {
              openAlbumItem({
                id: `online-album-${id}`,
                name: first.album,
                artist: first.artist,
                albumTitle: first.album,
                year: first.year,
                imageUrl: first.coverUrl,
                collectionId: id,
                trackCount: songs.length,
                type: 'album',
              });
            }
          }
          break;
        }
        case 'lyrics':
          setRightPanelMode('lyrics');
          setIsLyricsExpanded(true);
          break;
        case 'settings':
          setPage('settings');
          break;
        default:
          break;
      }
      if (r.panel && r.kind !== 'lyrics') {
        setRightPanelMode(r.panel);
        setIsLyricsExpanded(false);
      }
      if (r.modal === 'add-artist') setIsAddArtistModalOpen(true);
      else if (r.modal === 'new-playlist') setPlaylistEditor({ kind: 'new' });
      else if (r.modal === 'edit-playlist') {
        if (r.kind === 'playlist') {
          const pl = DEMO ? nth(DEMO_PLAYLISTS, r.id) : undefined;
          setPlaylistEditor({ kind: 'playlist', id: pl?.id || r.id || '' });
        } else {
          setPlaylistEditor({ kind: 'favorites' });
        }
      }
      setTimeout(() => {
        routeAppliedRef.current = true;
      }, 0);
    })();
    // Runs once: the URL the app was opened with
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the address bar on the open screen (replaceState: Back keeps working as before)
  useEffect(() => {
    if (!routeAppliedRef.current || page !== 'app') return;
    const path = sectionPath(
      activeAlbum,
      currentAlbumEntity,
      { q: exploreQuery, genre: exploreGenre },
      showLyrics && isLyricsExpanded
    );
    if (window.location.pathname + window.location.search !== path) {
      window.history.replaceState(window.history.state, '', path);
    }
  }, [activeAlbum, currentAlbumEntity, page, exploreQuery, exploreGenre, showLyrics, isLyricsExpanded]);

  // Mobile bottom nav
  type MobileTab = 'home' | 'search' | 'library' | 'live';
  const isLibrarySection =
    activeAlbum === 'favorites' || activeAlbum === 'playlists' || activeAlbum.startsWith(PLAYLIST_SECTION_PREFIX);
  const mobileTab: MobileTab | null = isMobileSearchOpen || (activeAlbum === 'explore' && mobileView !== 'sidebar' && page !== 'settings')
    ? 'search'
    : mobileView === 'sidebar'
      ? 'library'
      : page === 'settings'
        ? null
        : activeAlbum === 'friend'
          ? 'live'
          : isLibrarySection
            ? 'library'
            : 'home';

  const handleMobileTab = (tab: MobileTab) => {
    if (tab === 'search') {
      setIsMobileSearchOpen(false);
      leaveSettings();
      openExplore();
      setMobileView('player');
      return;
    }
    setIsMobileSearchOpen(false);
    leaveSettings();
    if (tab === 'home') {
      if (activeAlbum !== 'home') handleSelectAlbum('home');
      setMobileView('player');
    } else if (tab === 'library') {
      setMobileView('sidebar');
    } else {
      handleConnectFriendSpotify();
      setMobileView('player');
    }
  };

  return (
    <TrackActionsContext.Provider value={trackActions}>
    <div className="relative h-[100dvh] w-full kasatune-unified-canvas text-[#FAFAFA] flex flex-col overflow-hidden font-sans select-none">

      {/* 1. Floating Minimal Top Bar */}
      <Navbar
        searchQuery={searchFilter}
        onSearchChange={setSearchFilter}
        isFriendConnected={isFriendSyncConnected}
        onConnectFriendSpotify={() => {
          leaveSettings();
          handleConnectFriendSpotify();
        }}
        activeSection={activeAlbum}
        onSelectSection={(sec) => {
          leaveSettings();
          handleSelectAlbum(sec);
          setMobileView('player');
        }}
        isSettingsActive={page === 'settings'}
        onOpenSettings={openSettings}
        likedCount={likedTrackIds.length}
        pinnedCount={pinnedServers.length}
        playlistCount={playlists.length}
        mobileSearchOpen={isMobileSearchOpen}
        onMobileSearchOpenChange={setIsMobileSearchOpen}
        tracks={tracks}
        ownTracks={ownTracks}
        liveTracks={liveTracks}
        isLoadingLive={isLoadingLive}
        hasLiveError={hasLiveError}
        onRetryLive={() => setLiveAttempt((n) => n + 1)}
        onSelectTrack={handleSelectTrack}
        activeTrackId={activeTrack.id}
        isLikedTrack={isLiked}
        onToggleLikeTrack={toggleLike}
        onAddToQueue={handleAddToQueue}
        authUser={authUser}
        onAccountLogout={askLogout}
        onGoHome={() => {
          leaveSettings();
          handleSelectAlbum('home');
          setMobileView('player');
        }}
      />

      {/* 2. Unified Borderless Workspace (Single Fluid Canvas + Slide-Over Glass Drawer / Focus Lyrics View) */}
      <main className="relative z-10 flex-1 flex overflow-hidden min-h-0">
        {/* Mobile Koleksi (library) */}
        {mobileView === 'sidebar' && (
          <div className="flex-1 md:hidden h-full overflow-y-auto overflow-x-hidden px-3 pt-4 pb-28 custom-scrollbar k-page-in">
            <div className="flex items-center justify-between gap-2 px-1">
              <h1 className="text-[26px] font-bold text-[var(--k-ink)] tracking-[-0.02em]">Library</h1>
              <button
                type="button"
                onClick={() => setPlaylistEditor({ kind: 'new' })}
                className="k-press w-10 h-10 rounded-full flex items-center justify-center text-[var(--k-ink)] bg-[var(--k-hover)]"
                aria-label="Create playlist"
                title="Create playlist"
              >
                <Plus className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Playlists */}
            <ul className="mt-3 space-y-0.5" aria-label="Playlist">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    handleSelectAlbum('favorites');
                    setMobileView('player');
                  }}
                  className="k-lib-row"
                >
                  <FavoritesCover coverUrl={customPlaylist.coverUrl} className="w-14 h-14 rounded-[10px] flex-shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] font-semibold truncate ${activeAlbum === 'favorites' ? 'text-[#FF5E2B]' : 'text-[var(--k-ink)]'}`}>
                      {favoritesDisplayName}
                    </span>
                    <span className="block text-[13px] text-[var(--k-muted)] truncate mt-0.5">Playlist · {likedTrackIds.length} {likedTrackIds.length === 1 ? 'song' : 'songs'}</span>
                  </span>
                </button>
              </li>
              {playlists.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => openPlaylist(p.id)} className="k-lib-row">
                    <PlaylistCover playlist={p} className="w-14 h-14 rounded-[10px] flex-shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-[15px] font-semibold truncate ${
                          activeAlbum === `${PLAYLIST_SECTION_PREFIX}${p.id}` ? 'text-[#FF5E2B]' : 'text-[var(--k-ink)]'
                        }`}
                      >
                        {p.name}
                      </span>
                      <span className="block text-[13px] text-[var(--k-muted)] truncate mt-0.5">Playlist · {p.tracks.length} {p.tracks.length === 1 ? 'song' : 'songs'}</span>
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <button type="button" onClick={() => setPlaylistEditor({ kind: 'new' })} className="k-lib-row">
                  <span className="w-14 h-14 rounded-[10px] flex-shrink-0 border border-dashed border-[var(--k-track)] flex items-center justify-center text-[var(--k-muted)]">
                    <Plus className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-[15px] font-medium text-[var(--k-ink)]">Create playlist</span>
                </button>
              </li>
            </ul>

            {/* Artists */}
            <div className="mt-6 flex items-center justify-between px-1">
              <h2 className="text-[17px] font-bold text-[var(--k-ink)] tracking-tight">
                Artists <span className="text-[var(--k-muted)] font-medium tabular-nums">{pinnedServers.length || ''}</span>
              </h2>
            </div>
            <ul className="mt-1.5 space-y-0.5" aria-label="Saved artists">
              {pinnedServers.map((srv) => (
                <li key={srv.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectAlbum(srv.id, srv);
                      setMobileView('player');
                    }}
                    className="k-lib-row flex-1 min-w-0"
                  >
                    <span className="w-14 h-14 rounded-full overflow-hidden bg-[#141418] flex-shrink-0 flex items-center justify-center">
                      {isValidImageUrl(srv.imageUrl) ? (
                        <img
                          src={sizedImage(srv.imageUrl, 56)}
                          alt=""
                          width={56}
                          height={56}
                          loading="lazy"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <span className="text-xs font-semibold text-[var(--k-muted)] uppercase">{srv.name.slice(0, 2)}</span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[15px] font-semibold truncate ${activeAlbum === srv.id ? 'text-[#FF5E2B]' : 'text-[var(--k-ink)]'}`}>
                        {srv.name}
                      </span>
                      <span className="block text-[13px] text-[var(--k-muted)] mt-0.5">Artist</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePinServer(srv)}
                    className="k-press w-10 h-10 rounded-full flex items-center justify-center text-[var(--k-muted)] flex-shrink-0"
                    aria-label={`Remove ${srv.name} from your library`}
                  >
                    <X className="w-[18px] h-[18px]" aria-hidden="true" />
                  </button>
                </li>
              ))}
              <li>
                <button type="button" onClick={() => setIsAddArtistModalOpen(true)} className="k-lib-row">
                  <span className="w-14 h-14 rounded-full flex-shrink-0 border border-dashed border-[var(--k-track)] flex items-center justify-center text-[var(--k-muted)]">
                    <Plus className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-[15px] font-medium text-[var(--k-ink)]">Add artist</span>
                </button>
              </li>
            </ul>
          </div>
        )}

        {/* Unified Fluid Center Canvas (Smoothly shifts left when right pop-up drawer opens so listeners & durations stay visible) */}
        <div
          className={`flex-1 h-full min-w-0 overflow-hidden ${
            isDesktopDrawerOpen ? 'lg:pr-[392px] xl:pr-[416px]' : 'lg:pr-0'
          } ${mobileView === 'sidebar' ? 'hidden md:block' : 'block'}`}
        >
          <PageBoundary key={page === 'settings' ? 'settings' : activeAlbum}>
          <Suspense fallback={PageFallback}>
          {/* Mobile Dedicated Views or Expanded Desktop Focus Lyrics View */}
          {mobileView === 'lyrics' ? (
            <div className="lg:hidden h-full p-2.5 pb-20">
              <DynamicLyrics
                state={lyrics}
                onRetry={retryLyrics}
                colors={albumColors}
                onSeek={handleSeekFromLyrics}
                trackTitle={activeTrack.title}
                artistName={activeTrack.artist}
              />
            </div>
          ) : mobileView === 'queue' ? (
            <div className="lg:hidden h-full p-2.5 pb-20">
              <QueuePanel
                activeTrack={activeTrack}
                isPlaying={isPlaying}
                manualQueue={manualQueue}
                upcomingTracks={upcomingAutoTracks}
                upcomingLabel={upcomingLabel}
                isTrackCached={isTrackCached}
                onPlayQueuedTrack={handlePlayQueuedTrack}
                onRemoveQueuedTrack={handleRemoveQueuedTrack}
                onMoveQueuedTrack={handleMoveQueuedTrack}
                onClearQueue={handleClearQueue}
                onSelectUpcomingTrack={handleSelectUpcoming}
              />
            </div>
          ) : showLyrics && isLyricsExpanded ? (
            <div className="hidden lg:block h-full max-w-[1060px] mx-auto px-6 pt-3 pb-24">
              <DynamicLyrics
                state={lyrics}
                onRetry={retryLyrics}
                colors={albumColors}
                onSeek={handleSeekFromLyrics}
                trackTitle={activeTrack.title}
                artistName={activeTrack.artist}
                isExpanded={true}
                onToggleExpand={() => setIsLyricsExpanded(false)}
                onBackToNowPlaying={() => {
                  setIsLyricsExpanded(false);
                  setRightPanelMode('nowplaying');
                }}
                onClose={() => {
                  setIsLyricsExpanded(false);
                  setRightPanelMode(null);
                }}
              />
            </div>
          ) : page === 'settings' ? (
            <SettingsPage
              authUser={authUser}
              theme={theme}
              onChangeTheme={onChangeTheme}
              listenedSeconds={listeningStats.totalSeconds}
              artistListeningSec={listeningStats.byArtist}
              likedCount={likedTrackIds.length}
              pinnedCount={pinnedServers.length}
              isSpotifyConnected={isAuthenticated}
              onDisconnectSpotify={logout}
              spotifyClientId={clientId}
              onSetSpotifyClientId={setClientId}
              onLogout={askLogout}
              onBack={closeSettings}
            />
          ) : activeAlbum === 'playlists' ? (
            <PlaylistsHub
              playlists={playlists}
              likedCount={likedTrackIds.length}
              onOpenPlaylist={openPlaylist}
              onOpenFavorites={() => {
                handleSelectAlbum('favorites');
                setMobileView('player');
              }}
              favoritesCoverUrl={customPlaylist.coverUrl}
              favoritesName={favoritesDisplayName}
              onCreatePlaylist={() => setPlaylistEditor({ kind: 'new' })}
            />
          ) : activeAlbum === 'explore' ? (
            <ExplorePage
              genres={homeDiscovery?.genres || []}
              hasGenreError={hasHomeError}
              onRetryGenres={() => void loadHomeFeed(false)}
              query={exploreQuery}
              genre={exploreGenre}
              ownTracks={ownTracks}
              onQueryChange={setExploreQuery}
              onGenreChange={setExploreGenre}
              activeTrack={activeTrack}
              isPlaying={isPlaying}
              onSelectTrack={handleSelectTrack}
              onTogglePlay={togglePlay}
              onOpenArtist={openArtistItem}
              onOpenAlbum={openAlbumItem}
              isLikedTrack={isLiked}
              onToggleLikeTrack={toggleLike}
            />
          ) : activeAlbum === 'home' ? (
            <HomeFeed
              data={homeDiscovery}
              isLoading={isLoadingHome}
              hasError={hasHomeError}
              userName={authUser.name}
              tracks={tracks}
              recentTracks={recentTracks}
              likedTracks={likedTracks}
              artistListeningSec={listeningStats.byArtist}
              pinnedServers={pinnedServers}
              onOpenSavedArtist={(srv) => {
                handleSelectAlbum(srv.id as AlbumFilterType, srv);
                setMobileView('player');
              }}
              onOpenArtistByName={handleOpenArtistPage}
              onOpenAlbum={openAlbumItem}
              onOpenGenre={(genre) => openExplore('', genre || '')}
              onOpenAddArtist={() => setIsAddArtistModalOpen(true)}
              activeTrack={activeTrack}
              isPlaying={isPlaying}
              onSelectTrack={(trk, list) => handleSelectTrack(trk, list && { section: '', tracks: list })}
              onTogglePlay={togglePlay}
              onRefresh={() => void loadHomeFeed(true)}
              isLikedTrack={isLiked}
              onToggleLikeTrack={toggleLike}
              playlists={playlists}
              favoritesName={favoritesDisplayName}
              favoritesCoverUrl={customPlaylist.coverUrl}
              onOpenFavorites={() => {
                handleSelectAlbum('favorites');
                setMobileView('player');
              }}
              onOpenPlaylist={openPlaylist}
              onOpenPlaylists={() => {
                handleSelectAlbum('playlists');
                setMobileView('player');
              }}
              onCreatePlaylist={() => setPlaylistEditor({ kind: 'new' })}
            />
          ) : (
            <AlbumShowcase
              track={activeTrack}
              tracks={displayTracks}
              activeTrackId={activeTrack.id}
              colors={albumColors}
              isPlaying={isPlaying}
              onTogglePlay={togglePlay}
              onSelectTrack={handleSelectFromPage}
              friendStandbyInfo={{
                friendName: friendPlayback?.friendName || 'Friend',
                avatarUrl: friendPlayback?.avatarUrl,
                isStandby: Boolean(
                  isFriendSyncConnected &&
                  activeAlbum === 'friend' &&
                  friendPlayback &&
                  !friendPlayback.isPlaying &&
                  !friendPlayback.track
                ),
              }}
              friendHeaderSlot={
                <FriendSpotifyCard
                  playbackState={friendPlayback}

                  isLoading={isLoadingFriend}
                  isConnecting={isConnectingFriend}
                  isConnected={isFriendSyncConnected}
                  discordUserId={discordUserId}
                  friendsLiveMap={friendsLiveMap}
                  onSetDiscordUserId={handleSetDiscordUserId}
                  onConnectSpotify={handleConnectFriendSpotify}
                  onRefresh={refetchFriendSpotify}
                  onToggleConnect={handleToggleFriendSync}
                  onSwitchToMyMusic={handleSwitchToMyMusic}
                />
              }
              activeAlbum={activeAlbum}
              albumEntity={currentAlbumEntity}
              customPlaylist={customPlaylist}
              onOpenEditModal={() => setPlaylistEditor({ kind: 'favorites' })}
              isLikedTrack={isLiked}
              onToggleLikeTrack={toggleLike}
              onAddToQueue={handleAddToQueue}
              onToggleShuffle={toggleShuffle}
              isShuffle={isShuffle}
              pinnedServers={pinnedServers}
              onSelectArtist={(srv) => handleSelectAlbum(srv.id as AlbumFilterType, srv)}
              onTogglePinArtist={handleTogglePinServer}
              onOpenAddArtist={() => setIsAddArtistModalOpen(true)}
              playlist={openPlaylistData}
              onEditPlaylist={() => openPlaylistId && setPlaylistEditor({ kind: 'playlist', id: openPlaylistId })}
              onOpenAlbum={openAlbumItem}
              onDeletePlaylist={askDeletePlaylist}
              isLoadingTracks={isLoadingOnlineAlbum}
              hasLoadError={hasOnlineAlbumError}
              onRetryLoad={() => setOnlineAlbumAttempt((n) => n + 1)}
            />
          )}
          </Suspense>
          </PageBoundary>
        </div>

        {/* Desktop Slide-Over Glass Drawer (Now Playing / Docked Lyrics / Queue) */}
          {isDesktopDrawerOpen && (
            <div
              className="k-drawer-in hidden lg:block fixed top-[78px] right-5 bottom-[96px] w-[355px] xl:w-[380px] z-40"
            >
              {showNowPlaying && (
                <NowPlayingPanel
                  activeTrack={activeTrack}
                  colors={albumColors}
                  isPlaying={isPlaying}
                  isLiked={isLiked(activeTrack.id)}
                  onToggleLike={() => toggleLike(activeTrack)}
                  lyricsState={lyrics}
                  onRetryLyrics={retryLyrics}
                  onSeekMs={handleSeekFromLyrics}
                  onExpandLyrics={() => {
                    setIsLyricsExpanded(false);
                    setRightPanelMode('lyrics');
                  }}
                  onOpenQueue={() => setRightPanelMode('queue')}
                  onClose={() => setRightPanelMode(null)}
                  queueCount={manualQueue.length}
                  upcomingTracks={upcomingAutoTracks}
                  onSelectUpcomingTrack={handleSelectUpcoming}
                  onAddToQueue={handleAddToQueue}
                  onSelectArtist={(artistName, trk) => handleOpenArtistPage(artistName, trk || activeTrack)}
                />
              )}

              {showLyrics && (
                <DynamicLyrics
                  state={lyrics}
                  onRetry={retryLyrics}
                  colors={albumColors}
                  onSeek={handleSeekFromLyrics}
                  trackTitle={activeTrack.title}
                  artistName={activeTrack.artist}
                  onSelectArtist={(artistName) => handleOpenArtistPage(artistName, activeTrack)}
                  isExpanded={false}
                  onBackToNowPlaying={() => setRightPanelMode('nowplaying')}
                  onClose={() => setRightPanelMode(null)}
                />
              )}

              {showQueue && (
                <QueuePanel
                  activeTrack={activeTrack}
                  isPlaying={isPlaying}
                  manualQueue={manualQueue}
                  upcomingTracks={upcomingAutoTracks}
                  upcomingLabel={upcomingLabel}
                  isTrackCached={isTrackCached}
                  onPlayQueuedTrack={handlePlayQueuedTrack}
                  onRemoveQueuedTrack={handleRemoveQueuedTrack}
                  onMoveQueuedTrack={handleMoveQueuedTrack}
                  onClearQueue={handleClearQueue}
                  onSelectUpcomingTrack={handleSelectUpcoming}
                  onClose={() => setRightPanelMode(null)}
                />
              )}
            </div>
          )}
      </main>

      <Toaster />
      <ConfirmDialog request={confirmRequest} onClose={() => setConfirmRequest(null)} />

      {/* 3. Ultra-Slim Floating Glass Player Pill */}
      <PlayerBar
        trackTitle={activeTrack.title}
        artistName={activeTrack.artist}
        albumName={activeTrack.album}
        albumImageUrl={activeTrack.coverUrl}
        durationSec={displayDurationMs / 1000}
        isPlaying={isPlaying}
        onTogglePlay={togglePlay}
        onNextTrack={handleNextTrack}
        onPrevTrack={handlePrevTrack}
        isShuffle={isShuffle}
        onToggleShuffle={toggleShuffle}
        isRepeat={isRepeat}
        onToggleRepeat={toggleRepeat}
        volume={volume}
        onVolumeChange={setVolume}
        onSeek={seekToSeconds}
        colors={albumColors}
        isBuffering={isBuffering}
        showLyrics={showLyrics}
        onToggleLyrics={() => {
          if (window.innerWidth < 1024) {
            setMobileView((prev) => (prev === 'lyrics' ? 'player' : 'lyrics'));
          } else {
            setIsLyricsExpanded(false);
            setRightPanelMode((prev) => (prev === 'lyrics' ? null : 'lyrics'));
          }
        }}
        showQueue={showQueue}
        queueCount={manualQueue.length}
        onToggleQueue={() => {
          if (window.innerWidth < 1024) {
            setMobileView((prev) => (prev === 'queue' ? 'player' : 'queue'));
          } else {
            setIsLyricsExpanded(false);
            setRightPanelMode((prev) => (prev === 'queue' ? null : 'queue'));
          }
        }}
        onOpenPlayer={() => {
          if (window.innerWidth >= 1024) {
            setIsLyricsExpanded(false);
            setRightPanelMode((prev) => (prev === 'nowplaying' ? null : 'nowplaying'));
          } else {
            setMobileView('player');
          }
        }}
        onSelectArtist={(artistName) => handleOpenArtistPage(artistName, activeTrack)}
        isLiked={isLiked(activeTrack.id)}
        onToggleLike={() => toggleLike(activeTrack)}
        track={activeTrack}
        lyricsSlot={
          <DynamicLyrics
            variant="bare"
            state={lyrics}
            onRetry={retryLyrics}
            colors={albumColors}
            onSeek={handleSeekFromLyrics}
            trackTitle={activeTrack.title}
            artistName={activeTrack.artist}
          />
        }
        initialSheet={initialPlayerSheet}
        queueSlot={
          <QueuePanel
            variant="bare"
            activeTrack={activeTrack}
            isPlaying={isPlaying}
            manualQueue={manualQueue}
            upcomingTracks={upcomingAutoTracks}
            upcomingLabel={upcomingLabel}
            isTrackCached={isTrackCached}
            onPlayQueuedTrack={handlePlayQueuedTrack}
            onRemoveQueuedTrack={handleRemoveQueuedTrack}
            onMoveQueuedTrack={handleMoveQueuedTrack}
            onClearQueue={handleClearQueue}
            onSelectUpcomingTrack={handleSelectUpcoming}
          />
        }
      />

      {/* 3.5 Mobile bottom navigation */}
      <nav
        aria-label="Bottom navigation"
        className="md:hidden relative z-50 flex-shrink-0 grid grid-cols-4 h-[calc(58px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[var(--k-canvas)] border-t border-[var(--k-line)]"
      >
        {(
          [
            { id: 'home', label: 'Home', Icon: Home },
            { id: 'search', label: 'Search', Icon: Search },
            { id: 'library', label: 'Library', Icon: Library },
            { id: 'live', label: 'Live', Icon: Radio },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => handleMobileTab(id)}
            aria-current={mobileTab === id ? 'page' : undefined}
            className={`k-tab flex flex-col items-center justify-center gap-[3px] ${
              mobileTab === id ? 'text-[var(--k-ink)]' : 'text-[var(--k-muted)]'
            }`}
          >
            <span className="k-tab-icon relative w-14 h-8 rounded-full flex items-center justify-center">
              <Icon className="w-[21px] h-[21px]" strokeWidth={mobileTab === id ? 2.3 : 1.9} aria-hidden="true" />
              {id === 'live' && isFriendSyncConnected && (
                <span aria-hidden="true" className="absolute top-1 right-3.5 w-1.5 h-1.5 rounded-full bg-[#FF5E2B]" />
              )}
            </span>
            <span className="text-[11px] font-medium leading-none">{label}</span>
          </button>
        ))}
      </nav>

      {/* 4. Root-level Add Artist Modal (Works identically on both Mobile & Desktop) */}
      <AddAlbumModal
        isOpen={isAddArtistModalOpen}
        onClose={() => setIsAddArtistModalOpen(false)}
        pinnedServers={pinnedServers}
        onTogglePin={handleTogglePinServer}
        onSelectAndPin={(srv) => {
          handlePinServerIfNeeded(srv);
          handleSelectAlbum(srv.id as AlbumFilterType, srv);
          setMobileView('player');
          setIsAddArtistModalOpen(false);
        }}
      />

      {/* 5. Edit / create playlist sheet (Favorites, user playlists, new playlist) */}
      {playlistEditor?.kind === 'favorites' ? (
        <EditPlaylistModal
          isOpen
          onClose={() => setPlaylistEditor(null)}
          title="Edit Liked Songs"
          initialName={customPlaylist.name}
          initialDescription={customPlaylist.description}
          initialCoverUrl={isCustomFavoritesCover(customPlaylist.coverUrl) ? customPlaylist.coverUrl : ''}
          fallbackCover={<FavoritesCover className="w-full h-full" />}
          onSave={(data) => {
            updateFavoritesDetails({
              name: data.name,
              description: data.description,
              coverUrl: data.coverUrl || DEFAULT_FAVORITES_COVER,
            });
            setPlaylistEditor(null);
          }}
        />
      ) : playlistEditor?.kind === 'playlist' && editingPlaylist ? (
        <EditPlaylistModal
          isOpen
          onClose={() => setPlaylistEditor(null)}
          initialName={editingPlaylist.name}
          initialDescription={editingPlaylist.description}
          initialCoverUrl={editingPlaylist.coverUrl}
          fallbackCover={<PlaylistCover playlist={editingPlaylist} ignoreCustom className="w-full h-full" />}
          onSave={(data) => {
            updatePlaylistDetails(editingPlaylist.id, data);
            setPlaylistEditor(null);
            toast('Playlist updated');
          }}
        />
      ) : playlistEditor?.kind === 'new' ? (
        <EditPlaylistModal
          isOpen
          onClose={() => setPlaylistEditor(null)}
          title="New playlist"
          initialName=""
          onSave={(data) => {
            const id = createPlaylist(data.name || 'New playlist');
            if (data.description || data.coverUrl) {
              updatePlaylistDetails(id, { description: data.description, coverUrl: data.coverUrl });
            }
            setPlaylistEditor(null);
            openPlaylist(id);
            toast('Playlist created');
          }}
        />
      ) : null}
    </div>
    </TrackActionsContext.Provider>
  );
};

export const App: React.FC = () => {
  const [theme, setTheme] = useState<KasatuneTheme>(() => {
    try {
      const forced = demoThemeOverride();
      if (forced) return forced;
      const saved = localStorage.getItem('kasatune_theme_v1');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {}
    return 'dark';
  });

  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'light') {
      html.classList.add('theme-light');
      html.classList.remove('dark');
    } else {
      html.classList.remove('theme-light');
      html.classList.add('dark');
    }
    try {
      if (!demoThemeOverride()) localStorage.setItem('kasatune_theme_v1', theme);
    } catch {}
  }, [theme]);

  const [authUser, setAuthUser] = useState<AuthUser | null>(() => (DEMO ? DEMO_USER : getSavedSessionUser()));
  const [authError, setAuthError] = useState<string | null>(null);
  const [authRoute, setAuthRoute] = useState<AuthRoute>(() => getAuthRoute());
  const [isUi8Kit] = useState(() => isUi8KitRoute());
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(() => {
    if (DEMO) return false;
    return hasPendingGoogleCallback() || !getSavedSessionUser();
  });

  useEffect(() => {
    if (DEMO) return;
    let active = true;
    (async () => {
      // 1. Process Google OAuth redirect callback via module-level singleton (safe under React StrictMode!)
      if (hasPendingGoogleCallback()) {
        const result = await consumeGoogleOAuthCallback();
        if (!active) return;
        if (result?.user) {
          setAuthUser(result.user);
          setAuthError(null);
        } else if (result?.error) {
          setAuthError(result.error);
        }
        setIsCheckingSession(false);
        return;
      }

      // 2. Restore existing session from local storage or HttpOnly server cookie
      try {
        const user = await restoreAuthSession();
        if (active && user) {
          setAuthUser(user);
        }
      } finally {
        if (active) setIsCheckingSession(false);
      }
    })();

    const onHashChange = async () => {
      if (!hasPendingGoogleCallback()) return;
      setIsCheckingSession(true);
      const result = await consumeGoogleOAuthCallback();
      if (!active) return;
      if (result?.user) {
        setAuthUser(result.user);
        setAuthError(null);
      } else if (result?.error) {
        setAuthError(result.error);
      }
      setIsCheckingSession(false);
    };

    window.addEventListener('hashchange', onHashChange);

    return () => {
      active = false;
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  useEffect(() => {
    if (authUser) {
      saveSessionUser(authUser);
    }
  }, [authUser]);

  const handleAccountLogout = useCallback(async () => {
    if (DEMO) {
      window.history.replaceState(null, '', '/login');
      setAuthRoute('login');
      return;
    }
    await logoutAccount();
    setAuthUser(null);
  }, []);

  if (isUi8Kit) {
    return (
      <Suspense fallback={PageFallback}>
        <Ui8KitPage theme={theme} onChangeTheme={setTheme} />
      </Suspense>
    );
  }

  if (isCheckingSession) {
    return (
      <div className="h-[100dvh] w-full bg-[var(--k-canvas)] text-[var(--k-muted)] flex items-center justify-center text-[13px]" role="status">
        Signing you in…
      </div>
    );
  }

  if (!authUser || authRoute) {
    return (
      <PageBoundary>
      <Suspense fallback={PageFallback}>
      <AuthScreen
        initialError={authError}
        initialMode={authRoute === 'signup' ? 'signup' : 'login'}
        demo={DEMO}
        onAuthenticated={(u) => {
          saveSessionUser(u);
          setAuthError(null);
          setAuthUser(DEMO ? DEMO_USER : u);
          if (authRoute) {
            window.history.replaceState(null, '', '/');
            setAuthRoute(null);
          }
        }}
      />
      </Suspense>
      </PageBoundary>
    );
  }

  return (
    <AuthenticatedApp
      key={authUser.email}
      authUser={authUser}
      onAccountLogout={handleAccountLogout}
      theme={theme}
      onChangeTheme={setTheme}
    />
  );
};
