/**
 * App Component (Kasatune: Discord x Spotify Hybrid Architecture)
 * Unique, compelling layout architecture:
 * - Leftmost Discord Server Rail (Official album icons with squircle morphing & pill markers)
 * - Discord Channel Drawer (Category channels & instant-play tracks)
 * - Grand Vinyl Studio Stage (Spinning collector's vinyl disc, album metadata & discography table)
 * - High-Impact Kinetic Lyrics Theater (Apple Music / Spotify Sing full-height synced lyrics)
 * - Persistent Bottom Dock with Kasatune Warm Sunset Palette (#FFEAD3, #BFE7EA, #E89B5B, #D46743)
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Radio, X, Home, Library, LogOut, Search } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { SettingsPage, type KasatuneTheme } from './components/SettingsPage';
import { AuthScreen } from './components/AuthScreen';
import { HomeFeed, type HomeDiscoveryData } from './components/HomeFeed';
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
import { useCustomPlaylist, DEFAULT_FAVORITES_COVER } from './hooks/useCustomPlaylist';
import { usePlaylists, PLAYLIST_SECTION_PREFIX, playlistIdFromSection } from './hooks/usePlaylists';
import { TrackActionsContext, type TrackActions } from './components/TrackMenu';
import { PlaylistsHub, PlaylistCover, FavoritesCover, isCustomFavoritesCover } from './components/PlaylistsHub';
import { EditPlaylistModal } from './components/EditPlaylistModal';
import type { BackendRadioheadTrack } from './api/backend';
import { searchLiveMusic, fetchAlbumTracks, fetchArtistTracks, buildStreamUrl, searchLiveArtists, isValidImageUrl, isSameTrack, fetchHomeDiscovery, type LiveAlbumItem } from './api/liveSearch';
import { ExplorePage } from './components/ExplorePage';
import { Ui8KitPage } from './components/Ui8KitPage';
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
  prefetchAudioTrack,
  prefetchTrackLyrics,
  resolvePlaybackSource,
  subscribeMediaCache,
} from './utils/mediaCache';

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
  const kSavedPlaytime = scopedStorageKey(authUser.email, 'kasatune_saved_playtime');
  const kDiscordId = scopedStorageKey(authUser.email, 'kasatune_discord_user_id');
  const kListeningStats = scopedStorageKey(authUser.email, 'kasatune_listening_stats_v1');

  const [rightPanelMode, setRightPanelMode] = useState<'nowplaying' | 'lyrics' | 'queue' | null>(null);
  const [isLyricsExpanded, setIsLyricsExpanded] = useState<boolean>(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState<boolean>(false);
  const showNowPlaying = rightPanelMode === 'nowplaying';
  const showLyrics = rightPanelMode === 'lyrics';
  const showQueue = rightPanelMode === 'queue';
  const isDesktopDrawerOpen = Boolean(rightPanelMode && !(showLyrics && isLyricsExpanded));
  const [searchFilter, setSearchFilter] = useState('');
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreGenre, setExploreGenre] = useState('');
  const [exploreList, setExploreList] = useState<BackendRadioheadTrack[]>([]);
  const initialRouteRef = useRef(parseRoute());
  const [liveTracks, setLiveTracks] = useState<BackendRadioheadTrack[]>([]);
  const [isLoadingLive, setIsLoadingLive] = useState<boolean>(false);
  const [homeDiscovery, setHomeDiscovery] = useState<HomeDiscoveryData | null>(null);
  const [isLoadingHome, setIsLoadingHome] = useState<boolean>(true);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [homePlaybackList, setHomePlaybackList] = useState<BackendRadioheadTrack[]>([]);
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
  const [queueToast, setQueueToast] = useState<string | null>(null);
  const [, setCacheTick] = useState(0);
  const [manualQueue, setManualQueue] = useState<BackendRadioheadTrack[]>(() => {
    try {
      const snap = loadAccountDataSnapshot(authUser.email);
      if (snap && Array.isArray(snap.manualQueue) && snap.manualQueue.length > 0) {
        return snap.manualQueue;
      }
      const saved = localStorage.getItem(kQueue);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      if (snap && Array.isArray(snap.manualQueue)) return snap.manualQueue;
    } catch {}
    return [];
  });
  const [shuffleOrder, setShuffleOrder] = useState<BackendRadioheadTrack[]>([]);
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
            albumTitle: 'Popular Hits',
            imageUrl: '/covers/radiohead.jpg',
            type: 'artist',
          }
        );
      }
      if (item?.id === 'sheilaon7' && !isValidImageUrl(item.imageUrl)) {
        return {
          ...item,
          imageUrl: 'https://cdn-images.dzcdn.net/images/artist/9e6cc50e80a7dcb4dacc7eb15427335b/1000x1000-000000-80-0-0.jpg',
        };
      }
      return item;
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

  // Track whether user has mutated account data and whether async vault hydration finished
  const isVaultHydratedRef = useRef<boolean>(false);
  const didUserMutateRef = useRef<boolean>(false);

  const handleTogglePinServer = useCallback((server: PinnedServerItem) => {
    didUserMutateRef.current = true;
    setPinnedServers((prev) => {
      const exists = prev.some((s) => s.id === server.id);
      const next = exists ? prev.filter((s) => s.id !== server.id) : [...prev, server];
      safeLocalSet(kPinned, JSON.stringify(next));
      return next;
    });
  }, [kPinned]);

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

  // Keep heavy artist track cache in sessionStorage (capped at 8 artists) so it NEVER fills localStorage's 5MB quota!
  const [onlineAlbumTracks, setOnlineAlbumTracks] = useState<Record<string, BackendRadioheadTrack[]>>(() => {
    try {
      // Purge any legacy bloated localStorage cache so user account data always has plenty of room
      localStorage.removeItem('kasatune_online_tracks_cache_v3');
    } catch {}
    try {
      const saved = sessionStorage.getItem('kasatune_online_tracks_cache_v3');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });
  const [isLoadingOnlineAlbum, setIsLoadingOnlineAlbum] = useState<boolean>(false);

  const updateOnlineAlbumTracks = useCallback((key: string, songs: BackendRadioheadTrack[]) => {
    setOnlineAlbumTracks((prev) => {
      const next = { ...prev, [key]: songs };
      // Cap persisted sessionStorage cache to 8 most recent artists
      const keys = Object.keys(next);
      const trimmed: Record<string, BackendRadioheadTrack[]> = {};
      for (const k of keys.slice(-8)) {
        trimmed[k] = next[k];
      }
      try {
        sessionStorage.setItem('kasatune_online_tracks_cache_v3', JSON.stringify(trimmed));
      } catch {}
      return trimmed;
    });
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
        const match = artists.find((a) => isValidImageUrl(a.imageUrl));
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
    if (!query || query.length < 2) {
      setLiveTracks([]);
      setIsLoadingLive(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingLive(true);

    const timeoutId = setTimeout(async () => {
      try {
        const results = await searchLiveMusic(query, 12, controller.signal);
        setLiveTracks(results);
      } catch {
        setLiveTracks([]);
      } finally {
        setIsLoadingLive(false);
      }
    }, 350);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchFilter]);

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
    plainLyrics,
    isLoadingSong,
    isBackendOnline,
    isShuffle,
    isRepeat,
    selectTrack,
    nextTrack,
    prevTrack,
    toggleShuffle,
    toggleRepeat,
    refetchTracks,
  } = useMusicSync(authUser.email);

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
              safeLocalSet(kQueue, JSON.stringify(vault.manualQueue));
              return vault.manualQueue;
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
    currentTime: audioCurrentTimeSec,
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
      if (activeAlbum === 'friend' || isFriendSyncConnected) return;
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
      if (!cur || audioErrorFallbackIdRef.current === cur.id) return;
      audioErrorFallbackIdRef.current = cur.id;
      const fallbackUrl = buildStreamUrl(cur.artist, cur.title, cur.durationMs);
      if (resolvePlayableUrl(cur) !== fallbackUrl) {
        loadTrack(fallbackUrl, trackDurationSec(cur), true);
      }
    },
  });

  const loadTrackAudio = useCallback(
    (track: BackendRadioheadTrack, autoPlay: boolean = true, atSec: number = 0) => {
      loadTrack(resolvePlayableUrl(track), trackDurationSec(track), autoPlay, atSec);
    },
    [loadTrack]
  );

  // Real listening duration counter: ticks +1s only while audio is actively playing (R-17 honest telemetry)
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      const artistKey = (activeTrackRef.current?.artist || '').trim().toLowerCase();
      setListeningStats((prev) => {
        const next = {
          totalSeconds: prev.totalSeconds + 1,
          byArtist: artistKey
            ? { ...prev.byArtist, [artistKey]: (prev.byArtist[artistKey] || 0) + 1 }
            : prev.byArtist,
        };
        if (next.totalSeconds % 5 === 0) {
          safeLocalSet(kListeningStats, JSON.stringify(next));
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, kListeningStats]);

  // 5. Real-Time Friend Spotify Detection & Playtime Sync Hub
  const {
    playbackState: friendPlayback,
    liveProgressMs: friendLiveProgressMs,
    isLoading: isLoadingFriend,
    isConnecting: isConnectingFriend,
    discordUserId,
    setDiscordUserId,
    friendsLiveMap,
    connectSpotify: connectFriendSpotify,
    fetchNowPlaying: refetchFriendSpotify,
    toggleFriendPlayback,
  } = useFriendSpotify();

  // Session & Playtime Persistence: Restore exact track & progress position on refresh
  const hasRestoredSavedTrackRef = useRef(false);
  useEffect(() => {
    if (!hasRestoredSavedTrackRef.current && tracks.length > 0) {
      hasRestoredSavedTrackRef.current = true;
      try {
        const isFriendMode = activeAlbum === 'friend' && isFriendSyncConnected;
        if (isFriendMode) {
          // If the last condition was friend live sync, do not overwrite with saved standalone song!
          // Friend sync engine will restore the friend's exact song and progress.
          return;
        }

        const savedTrackStr = localStorage.getItem(kSavedTrack);
        let savedTrack: BackendRadioheadTrack | null = null;
        if (savedTrackStr) {
          try {
            savedTrack = JSON.parse(savedTrackStr);
          } catch {}
        }

        const savedTrackId = localStorage.getItem(kSavedTrackId);
        const savedTimeStr = localStorage.getItem(kSavedPlaytime);
        const savedTime = savedTimeStr ? parseFloat(savedTimeStr) : 0;

        const onlineTracksForActive = activeAlbum ? onlineAlbumTracks[activeAlbum] : undefined;
        const targetTrack =
          savedTrack ||
          (savedTrackId && (tracks.find((t) => t.id === savedTrackId) || onlineTracksForActive?.find((t) => t.id === savedTrackId))) ||
          (onlineTracksForActive && onlineTracksForActive.length > 0 && onlineTracksForActive[0]) ||
          (activeAlbum && activeAlbum !== 'home' && activeAlbum !== 'friend' && tracks.find((t) => matchesAlbumFilter(t, activeAlbum, likedTrackIds))) ||
          null;

        if (targetTrack) {
          selectTrack(targetTrack);
          loadTrackAudio(targetTrack, false, savedTime);
        }
      } catch (e) {
        console.error('Failed to restore saved track/playtime', e);
      }
    }
  }, [tracks, selectTrack, loadTrack, activeAlbum, isFriendSyncConnected]);

  // Track friend sync identity refs to prevent infinite reload loops and seek storms
  const currentFriendTrackKeyRef = useRef<string>('');
  const lastSyncedPreviewUrlRef = useRef<string>('');
  const lastSyncedLyricsRef = useRef<string>('');
  const lastFriendSeekTimeRef = useRef<number>(0);

  // Safe Track Matcher: Prioritizes full studio recordings from library, preventing accidental cross-artist matches
  const resolveTargetTrack = useCallback((friendTrack: FriendTrack, tracksList: BackendRadioheadTrack[]): BackendRadioheadTrack => {
    const cleanA = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    const fTitle = cleanA(friendTrack.title);
    const fArtist = cleanA(friendTrack.artist);

    const matched = tracksList.find((t) => {
      if (friendTrack.id && t.id === friendTrack.id) return true;
      const tTitle = cleanA(t.title);
      const tArtist = cleanA(t.artist);
      if (tTitle.length > 1 && tTitle === fTitle) {
        if (!fArtist || !tArtist || tArtist.includes(fArtist) || fArtist.includes(tArtist)) return true;
      }
      const artistMatch = tArtist && fArtist && (tArtist.includes(fArtist) || fArtist.includes(tArtist));
      if (artistMatch && tTitle.length > 1 && fTitle.length > 1) {
        if (tTitle.includes(fTitle) || fTitle.includes(tTitle)) return true;
      }
      return false;
    });

    if (matched) {
      return {
        ...matched,
        // Always prefer the full studio recording with full intro from library!
        previewUrl: matched.previewUrl || friendTrack.previewUrl || '',
        syncedLyrics: matched.syncedLyrics || friendTrack.syncedLyrics || '',
        durationMs: matched.durationMs || friendTrack.durationMs || 235000,
      };
    }

    return {
      id: friendTrack.id,
      title: friendTrack.title,
      artist: friendTrack.artist,
      album: friendTrack.album,
      year: new Date().getFullYear(),
      coverUrl: friendTrack.coverUrl || '',
      previewUrl: friendTrack.previewUrl || '',
      durationMs: friendTrack.durationMs || 235000,
      bpm: 120,
      mood: 'Spotify Live Presence',
      syncedLyrics: friendTrack.syncedLyrics || '',
      spotifyUrl: friendTrack.spotifyUrl || '',
    };
  }, []);

  // Master Real-Time Friend Spotify Synchronization Engine
  useEffect(() => {
    if (!isFriendSyncConnected || activeAlbum !== 'friend') {
      currentFriendTrackKeyRef.current = '';
      lastSyncedPreviewUrlRef.current = '';
      lastSyncedLyricsRef.current = '';
      return;
    }

    if (!friendPlayback || !friendPlayback.track) return;

    const friendTrack = friendPlayback.track;
    const friendTrackKey = `${friendTrack.id || ''}:${friendTrack.artist}-${friendTrack.title}`.toLowerCase();
    const isNewTrack = currentFriendTrackKeyRef.current !== friendTrackKey;
    const hasNewAudioPreview = Boolean(
      friendTrack.previewUrl && friendTrack.previewUrl !== lastSyncedPreviewUrlRef.current
    );
    const hasNewLyrics = Boolean(
      friendTrack.syncedLyrics && friendTrack.syncedLyrics !== lastSyncedLyricsRef.current
    );

    // 1. Only execute track switch when the song has actually changed or audio preview/lyrics arrived
    if (isNewTrack || hasNewAudioPreview || hasNewLyrics) {
      currentFriendTrackKeyRef.current = friendTrackKey;
      lastSyncedPreviewUrlRef.current = friendTrack.previewUrl || '';
      lastSyncedLyricsRef.current = friendTrack.syncedLyrics || '';

      const target = resolveTargetTrack(friendTrack, tracks);

      if (isNewTrack || hasNewLyrics) {
        selectTrack(target);
      }

      if (isNewTrack || hasNewAudioPreview) {
        const friendSec = Math.max(0, friendLiveProgressMs / 1000);
        // Preserve intro in full if track is in initial intro (< 8s)
        const safeFriendSec = friendSec < 8 ? 0 : friendSec;
        loadTrackAudio(target, friendPlayback.isPlaying, safeFriendSec);
      }
      return;
    }

    // 2. Play / Pause Sync
    if (friendPlayback.isPlaying && !isPlaying) {
      if (audioDurationSec > 0 && audioCurrentTimeSec >= audioDurationSec - 0.5) {
        // Track finished naturally, do not loop or restart from 0
      } else {
        play();
      }
    } else if (!friendPlayback.isPlaying && isPlaying) {
      pause();
    }

    // 3. Gentle Drift Correction (Throttled, only on studio tracks)
    const friendSec = friendLiveProgressMs / 1000;
    const drift = Math.abs(audioCurrentTimeSec - friendSec);
    const now = Date.now();

    if (!friendPlayback.isPlaying) {
      if (drift > 0.1 && now - lastFriendSeekTimeRef.current > 500) {
        lastFriendSeekTimeRef.current = now;
        seekToSeconds(friendSec);
      }
    } else {
      if (audioDurationSec >= 45 && drift > 1.2 && now - lastFriendSeekTimeRef.current > 3500) {
        lastFriendSeekTimeRef.current = now;
        seekToSeconds(friendSec);
      }
    }
  }, [
    isFriendSyncConnected,
    activeAlbum,
    friendPlayback?.track?.id,
    friendPlayback?.track?.title,
    friendPlayback?.track?.artist,
    friendPlayback?.track?.previewUrl,
    friendPlayback?.isPlaying,
    friendLiveProgressMs,
    audioCurrentTimeSec,
    tracks,
    isPlaying,
    play,
    pause,
    seekToSeconds,
    selectTrack,
    loadTrack,
    resolveTargetTrack,
  ]);

  // Load real-time global Home discovery (Top Songs {currentYear}, GTA VI Viral, & Random Recommendations)
  const loadHomeFeed = useCallback(async (forceRefresh: boolean = false) => {
    setIsLoadingHome(true);
    setHomeError(null);
    try {
      const data = await fetchHomeDiscovery(forceRefresh);
      setHomeDiscovery(data);
      // For a fresh account with no saved track yet, prepare the #1 global hit instead of any legacy default
      if (!forceRefresh && !localStorage.getItem(kSavedTrack) && data.topGlobal.length > 0) {
        const topSong = data.topGlobal[0];
        selectTrack(topSong);
        loadTrackAudio(topSong, false);
      }
    } catch {
      setHomeError("Couldn't reach the charts right now. Tap Try again.");
    } finally {
      setIsLoadingHome(false);
    }
  }, [kSavedTrack, selectTrack, loadTrack]);

  useEffect(() => {
    loadHomeFeed(false);
  }, [loadHomeFeed]);

  // Filter tracks based on active stage (Home, Favorites, Artist, or Local Library)
  const displayTracks = useMemo(() => {
    if (activeAlbum === 'home') {
      if (homePlaybackList.length > 0) return homePlaybackList;
      return homeDiscovery?.topGlobal || [];
    }
    if (activeAlbum === 'explore') return exploreList;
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
  }, [tracks, activeAlbum, likedTracks, likedTrackIds, onlineAlbumTracks, homePlaybackList, homeDiscovery, playlists, exploreList]);

  // Auto-fetch artist / album popular tracks on refresh or category load
  useEffect(() => {
    if (!activeAlbum || isCollectionSection(activeAlbum)) return;
    if (onlineAlbumTracks[activeAlbum] && onlineAlbumTracks[activeAlbum].length > 0) return;

    let isSubscribed = true;
    const loadCategoryTracks = async () => {
      let entity = currentAlbumEntity;
      if (!entity) {
        entity = CATALOG_ALBUMS.find((c) => c.id === activeAlbum) || null;
      }
      if (!entity) {
        try {
          const savedPinned = localStorage.getItem(kPinned);
          if (savedPinned) {
            const list: PinnedServerItem[] = JSON.parse(savedPinned);
            entity = list.find((s) => s.id === activeAlbum) || null;
          }
        } catch {}
      }

      const targetArtist =
        entity?.artist ||
        (activeAlbum.startsWith('online-artist-')
          ? decodeURIComponent(activeAlbum.replace('online-artist-', ''))
          : activeAlbum);

      if (entity?.collectionId || targetArtist) {
        setIsLoadingOnlineAlbum(true);
        try {
          let songs: BackendRadioheadTrack[] = [];
          if (entity?.collectionId) {
            songs = await fetchAlbumTracks(entity.collectionId);
          } else if (targetArtist) {
            songs = await fetchArtistTracks(targetArtist);
            if (songs.length === 0) {
              const primaryArtist = targetArtist.split(/\s*(?:,|&|feat\.?|ft\.?|x)\s*/i)[0]?.trim();
              if (primaryArtist && primaryArtist.toLowerCase() !== targetArtist.toLowerCase()) {
                songs = await fetchArtistTracks(primaryArtist);
              }
            }
          }
          if (isSubscribed && songs.length > 0) {
            updateOnlineAlbumTracks(activeAlbum, songs);
            repairServerImage(activeAlbum, songs[0].coverUrl);
          }
        } catch (e) {
          console.error('Failed to auto-load category songs:', e);
        } finally {
          if (isSubscribed) {
            setIsLoadingOnlineAlbum(false);
          }
        }
      }
    };

    loadCategoryTracks();
    return () => {
      isSubscribed = false;
    };
  }, [activeAlbum, currentAlbumEntity, onlineAlbumTracks]);

  // Keep document tab title cleanly set to Kasatune
  useEffect(() => {
    if (activeTrack && activeTrack.title) {
      document.title = `${activeTrack.title} • ${activeTrack.artist} | Kasatune`;
    } else {
      document.title = 'Kasatune';
    }
  }, [activeTrack]);

  // Switch Discord Server category & automatically load the primary track
  const handleSelectAlbum = useCallback(
    async (album: AlbumFilterType | string, serverItem?: PinnedServerItem) => {
      setActiveAlbum(album as AlbumFilterType);
      safeLocalSet(kActiveAlbum, album);

      // Resolve and showcase the Artist / Album Entity
      let resolvedEntity: PinnedServerItem | null = serverItem || null;
      if (!resolvedEntity) {
        resolvedEntity = CATALOG_ALBUMS.find((c) => c.id === album) || null;
      }
      if (!resolvedEntity) {
        if (album === 'richbrian') {
          resolvedEntity = {
            id: 'richbrian',
            name: 'Rich Brian',
            artist: 'Rich Brian',
            albumTitle: 'Popular Hits',
            year: 2024,
            imageUrl: 'https://cdn-images.dzcdn.net/images/artist/432a97f2d8da2aa987b7cc721936ea7e/1000x1000-000000-80-0-0.jpg',
            type: 'artist',
          };
        } else if (album === 'sheilaon7') {
          resolvedEntity = {
            id: 'sheilaon7',
            name: 'Sheila On 7',
            artist: 'Sheila On 7',
            albumTitle: 'Diskografi Lengkap',
            year: 1999,
            imageUrl: 'https://cdn-images.dzcdn.net/images/artist/9e6cc50e80a7dcb4dacc7eb15427335b/1000x1000-000000-80-0-0.jpg',
            type: 'artist',
          };
        } else if (album === 'radiohead') {
          resolvedEntity = {
            id: 'radiohead',
            name: 'Radiohead',
            artist: 'Radiohead',
            albumTitle: '9 Studio Albums Collection',
            year: 1993,
            imageUrl: 'https://cdn-images.dzcdn.net/images/artist/0d58cfbc90f2e776608bcdc0c45a4711/1000x1000-000000-80-0-0.jpg',
            type: 'artist',
          };
        } else if (album === 'playboicarti') {
          resolvedEntity = {
            id: 'playboicarti',
            name: 'Playboi Carti',
            artist: 'Playboi Carti',
            albumTitle: 'Whole Lotta Red & Die Lit',
            year: 2020,
            imageUrl: 'https://cdn-images.dzcdn.net/images/artist/b90097972a60d9d8598a79a786be1a3a/1000x1000-000000-80-0-0.jpg',
            type: 'artist',
          };
        } else if (album === 'vander' || album === 'vender') {
          resolvedEntity = {
            id: 'vander',
            name: 'vander! / vender!',
            artist: 'vander! (vandereism)',
            albumTitle: 'KING MOKONDO & Bencana Alam',
            year: 2025,
            imageUrl: '/covers/vander.jpg',
            type: 'artist',
          };
        }
      }
      setCurrentAlbumEntity(resolvedEntity);
      try {
        if (resolvedEntity) {
          safeLocalSet(kActiveEntity, JSON.stringify(resolvedEntity));
        } else {
          localStorage.removeItem(kActiveEntity);
        }
      } catch {}

      if (album === 'home') {
        setCurrentAlbumEntity(null);
        try {
          localStorage.removeItem(kActiveEntity);
        } catch {}
        return;
      }

      // Opening a collection (favorites, playlists, artist, album) never starts
      // playback by itself: the listener picks which song to play.
      if (album === 'favorites' || album === 'playlists' || album.startsWith('playlist-')) {
        return;
      } else if (album === 'friend') {
        setIsFriendSyncConnected(true);
        try {
          localStorage.setItem(kFriendConn, 'true');
        } catch {}

        if (friendPlayback?.track) {
          const target = resolveTargetTrack(friendPlayback.track, tracks);
          const currentFriendSec = Math.max(
            0,
            (friendLiveProgressMs > 0 ? friendLiveProgressMs : friendPlayback.progressMs || 0) / 1000
          );
          selectTrack(target);
          loadTrackAudio(target, true, currentFriendSec);
          if (currentFriendSec > 0) {
            seekToSeconds(currentFriendSec);
          }
          play();
        }
      } else if (album.startsWith('online-') || serverItem?.collectionId || serverItem?.type === 'artist') {
        // Dynamic Global Live Online Album / Artist
        let fetchedSongs: BackendRadioheadTrack[] = onlineAlbumTracks[album] || [];
        if (fetchedSongs.length === 0) {
          setIsLoadingOnlineAlbum(true);
          try {
            if (serverItem?.collectionId) {
              fetchedSongs = await fetchAlbumTracks(serverItem.collectionId);
            } else if (serverItem?.artist) {
              fetchedSongs = await fetchArtistTracks(serverItem.artist);
            }
          } catch (e) {
            console.error('Error fetching online album tracks:', e);
          } finally {
            setIsLoadingOnlineAlbum(false);
          }

          if (fetchedSongs.length > 0) {
            updateOnlineAlbumTracks(album, fetchedSongs);
            repairServerImage(album, fetchedSongs[0].coverUrl);
          }
        }
      }
      // Built-in catalog artists/albums only show their songs as well (no autoplay)
    },
    [tracks, selectTrack, loadTrack, friendPlayback, friendLiveProgressMs, seekToSeconds, play, resolveTargetTrack, onlineAlbumTracks]
  );

  // Toggle Live Sync connection state and start immediate playback at friend's current playtime
  const handleToggleFriendSync = useCallback(() => {
    setIsFriendSyncConnected((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(kFriendConn, String(next));
      } catch {}

      if (next) {
        setActiveAlbum('friend');
        try {
          localStorage.setItem(kActiveAlbum, 'friend');
        } catch {}

        if (friendPlayback?.track) {
          const target = resolveTargetTrack(friendPlayback.track, tracks);
          const currentFriendSec = Math.max(
            0,
            (friendLiveProgressMs > 0 ? friendLiveProgressMs : friendPlayback.progressMs || 0) / 1000
          );
          selectTrack(target);
          loadTrackAudio(target, true, currentFriendSec);
          if (currentFriendSec > 0) {
            seekToSeconds(currentFriendSec);
          }
          play();
        }
      } else {
        let targetAlbum = 'favorites';
        try {
          const savedAlbum = localStorage.getItem(kActiveAlbum);
          if (savedAlbum && savedAlbum !== 'friend') {
            targetAlbum = savedAlbum;
          } else {
            const savedPinned = localStorage.getItem(kPinned);
            if (savedPinned) {
              const list = JSON.parse(savedPinned);
              if (Array.isArray(list) && list.length > 0) {
                targetAlbum = list[0].id;
              }
            }
          }
        } catch {}
        setActiveAlbum(targetAlbum as AlbumFilterType);
        try {
          localStorage.setItem(kActiveAlbum, targetAlbum);
        } catch {}
      }

      return next;
    });
  }, [friendPlayback, friendLiveProgressMs, tracks, selectTrack, loadTrack, seekToSeconds, play, resolveTargetTrack]);

  // Direct connect to friend's live music session
  const handleConnectFriendSpotify = useCallback(() => {
    setIsFriendSyncConnected(true);
    setActiveAlbum('friend');
    try {
      localStorage.setItem(kFriendConn, 'true');
      localStorage.setItem(kActiveAlbum, 'friend');
    } catch {}

    if (friendPlayback?.track) {
      const target = resolveTargetTrack(friendPlayback.track, tracks);
      const currentFriendSec = Math.max(
        0,
        (friendLiveProgressMs > 0 ? friendLiveProgressMs : friendPlayback.progressMs || 0) / 1000
      );
      selectTrack(target);
      loadTrackAudio(target, true, currentFriendSec);
      if (currentFriendSec > 0) {
        seekToSeconds(currentFriendSec);
      }
      play();
    }
  }, [friendPlayback, friendLiveProgressMs, tracks, selectTrack, loadTrack, seekToSeconds, play, resolveTargetTrack]);

  // Set active friend Discord User ID and immediately sync if in friend mode
  const handleSetDiscordUserId = useCallback((id: string) => {
    // Reset track identity refs immediately so new friend's track is recognized and loaded fresh
    currentFriendTrackKeyRef.current = '';
    lastSyncedLyricsRef.current = '';
    lastSyncedPreviewUrlRef.current = '';
    lastFriendSeekTimeRef.current = 0;

    setDiscordUserId(id);
    try {
      localStorage.setItem(kDiscordId, id);
    } catch {}
    setIsFriendSyncConnected(true);
    setActiveAlbum('friend');
    try {
      localStorage.setItem(kFriendConn, 'true');
      localStorage.setItem(kActiveAlbum, 'friend');
    } catch {}
  }, [setDiscordUserId]);

  // Switch to Autonomous / Personal Music Mode (Saved Artist / Liked Songs / etc.)
  const handleSwitchToMyMusic = useCallback(() => {
    setIsFriendSyncConnected(false);
    try {
      localStorage.setItem(kFriendConn, 'false');
    } catch {}

    let targetAlbum = 'favorites';
    let targetEntity: PinnedServerItem | null = null;
    try {
      const savedAlbum = localStorage.getItem(kActiveAlbum);
      const savedEntityStr = localStorage.getItem(kActiveEntity);
      if (savedEntityStr) {
        targetEntity = JSON.parse(savedEntityStr);
      }
      if (savedAlbum && savedAlbum !== 'friend') {
        targetAlbum = savedAlbum;
      } else {
        const savedPinned = localStorage.getItem(kPinned);
        if (savedPinned) {
          const list = JSON.parse(savedPinned);
          if (Array.isArray(list) && list.length > 0) {
            targetAlbum = list[0].id;
            targetEntity = list[0];
          }
        }
      }
    } catch {}

    setActiveAlbum(targetAlbum as AlbumFilterType);
    if (targetEntity) {
      setCurrentAlbumEntity(targetEntity);
    }
    try {
      localStorage.setItem(kActiveAlbum, targetAlbum);
    } catch {}

    // Restore saved track or first available track
    const savedTrackStr = localStorage.getItem(kSavedTrack);
    let targetTrack: BackendRadioheadTrack | null = null;
    if (savedTrackStr) {
      try {
        targetTrack = JSON.parse(savedTrackStr);
      } catch {}
    }
    if (!targetTrack) {
      targetTrack = tracks.find((t) => matchesAlbumFilter(t, targetAlbum as AlbumFilterType, likedTrackIds)) || tracks[0];
    }

    if (targetTrack) {
      selectTrack(targetTrack);
      loadTrackAudio(targetTrack, true);
    }
  }, [tracks, selectTrack, loadTrack, likedTrackIds]);

  // Listen Along with Friend: Matches song & syncs playtime position in real time!
  const handleListenAlong = useCallback(
    (trackTitle: string, progressMs: number) => {
      const normalizedTarget = trackTitle.toLowerCase().trim();
      const matchedTrack =
        tracks.find(
          (t) =>
            t.title.toLowerCase().includes(normalizedTarget) ||
            normalizedTarget.includes(t.title.toLowerCase())
        ) || tracks[0];

      if (matchedTrack) {
        selectTrack(matchedTrack);
        try {
          localStorage.setItem(kSavedTrackId, matchedTrack.id);
        } catch {}
        loadTrackAudio(matchedTrack, true);
        const seekSec = Math.max(0, progressMs / 1000);
        seekToSeconds(seekSec);
      }
    },
    [tracks, selectTrack, loadTrack, seekToSeconds]
  );

  // Navigate cleanly to an Artist's album & discography page when clicking their name
  const handleOpenArtistPage = useCallback(
    (rawArtistName: string, fallbackTrack?: BackendRadioheadTrack) => {
      const cleanName = (rawArtistName || '').trim();
      if (!cleanName) return;

      const normalized = cleanName.toLowerCase();
      const matchedPinned = pinnedServers.find(
        (s) => s.artist.trim().toLowerCase() === normalized || s.name.trim().toLowerCase() === normalized
      );
      const matchedCatalog = CATALOG_ALBUMS.find(
        (c) => c.artist.trim().toLowerCase() === normalized || c.name.trim().toLowerCase() === normalized
      );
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
          albumTitle: fallbackTrack?.album || 'Discography',
          year: fallbackTrack?.year || new Date().getFullYear(),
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
    [pinnedServers, kActiveAlbum, kActiveEntity]
  );

  // Synchronous Track Change Handler: Guarantees audio & lyrics stay 100% in sync, AUTOPLAYS, and opens Now Playing drawer
  const handleSelectTrack = useCallback((track: BackendRadioheadTrack) => {
    // If friend is not playing and user explicitly chose a track, switch to autonomous mode
    if (activeAlbum === 'friend' && friendPlayback && !friendPlayback.isPlaying) {
      setIsFriendSyncConnected(false);
    }

    try {
      localStorage.setItem(kSavedTrackId, track.id);
      localStorage.setItem(kSavedTrack, JSON.stringify(track));
      localStorage.setItem(kActiveAlbum, activeAlbum);
    } catch {}

    // On mobile, auto-navigate to player stage; on desktop, immediately pop open the Now Playing side drawer
    setMobileView('player');
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setIsLyricsExpanded(false);
      setRightPanelMode('nowplaying');
    }

    if (isSameTrack(track, activeTrack)) {
      togglePlay();
    } else {
      selectTrack(track);
      loadTrackAudio(track, true);
    }
  }, [activeAlbum, friendPlayback, activeTrack, isPlaying, togglePlay, selectTrack, loadTrack]);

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

  const showQueueFeedback = useCallback((msg: string) => {
    setQueueToast(msg);
  }, []);

  useEffect(() => {
    if (!queueToast) return;
    const t = setTimeout(() => setQueueToast(null), 1800);
    return () => clearTimeout(t);
  }, [queueToast]);

  const handleAddToQueue = useCallback(
    (track: BackendRadioheadTrack) => {
      updateManualQueue((prev) => [...prev, track]);
      showQueueFeedback(`Added to queue: ${track.title}`);
      // Pre-warm audio + lyrics immediately in background
      resolvePlaybackSource(resolvePlayableUrl(track)).catch(() => {});
      if (!track.syncedLyrics) {
        prefetchTrackLyrics(track.title, track.artist, track.durationMs).catch(() => {});
      }
    },
    [updateManualQueue, showQueueFeedback]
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
    updateManualQueue(() => []);
  }, [updateManualQueue]);

  // Deterministic Fisher-Yates shuffle order so random switching is instant & prefetched!
  useEffect(() => {
    const source = displayTracks.length > 0 ? displayTracks : tracks;
    if (!isShuffle || source.length <= 1) {
      setShuffleOrder([]);
      return;
    }
    const pool = source.filter((t) => !isSameTrack(t, activeTrack));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setShuffleOrder(pool);
  }, [isShuffle, activeAlbum, displayTracks.length]);

  const upcomingAutoTracks = useMemo(() => {
    const source = displayTracks.length > 0 ? displayTracks : tracks;
    if (source.length === 0) return [];
    if (isShuffle && shuffleOrder.length > 0) {
      return shuffleOrder.filter((t) => !isSameTrack(t, activeTrack));
    }
    const currentIdx = source.findIndex((t) => isSameTrack(t, activeTrack));
    if (currentIdx === -1) return source;
    return [...source.slice(currentIdx + 1), ...source.slice(0, currentIdx)];
  }, [displayTracks, tracks, isShuffle, shuffleOrder, activeTrack]);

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
        if (!item.syncedLyrics) prefetchTrackLyrics(item.title, item.artist, item.durationMs).catch(() => {});
        await resolvePlaybackSource(resolvePlayableUrl(item), controller.signal);
      }
      if (!controller.signal.aborted) {
        await prefetchAudioTrack(resolvePlayableUrl(toWarm[0]), controller.signal);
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
      selectTrack(target);
      loadTrackAudio(target, true);
    },
    [manualQueue, updateManualQueue, selectTrack, loadTrack]
  );

  const isTrackCached = useCallback((t: BackendRadioheadTrack) => {
    return isAudioInRamCache(resolvePlayableUrl(t));
  }, []);

  const handleNextTrack = useCallback(() => {
    // 1. Always drain manual Queue first
    if (manualQueue.length > 0) {
      const nextQueued = manualQueue[0];
      updateManualQueue((prev) => prev.slice(1));
      selectTrack(nextQueued);
      loadTrackAudio(nextQueued, true);
      return;
    }

    // 2. Shuffle mode: pull from pre-computed (and pre-cached!) shuffleOrder
    const source = displayTracks.length > 0 ? displayTracks : tracks;
    if (source.length === 0) return;

    if (isShuffle) {
      let pool = shuffleOrder.filter((t) => !isSameTrack(t, activeTrack));
      if (pool.length === 0) {
        pool = source.filter((t) => !isSameTrack(t, activeTrack));
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
      }
      const nextTrk = pool[0] || source[0];
      setShuffleOrder(pool.slice(1));
      selectTrack(nextTrk);
      loadTrackAudio(nextTrk, true);
      return;
    }

    // 3. Sequential next track
    const currentIdx = source.findIndex((t) => isSameTrack(t, activeTrack));
    const nextIndex = ((currentIdx >= 0 ? currentIdx : -1) + 1) % source.length;
    const nextTrk = source[nextIndex];
    selectTrack(nextTrk);
    loadTrackAudio(nextTrk, true);
  }, [manualQueue, updateManualQueue, displayTracks, tracks, activeTrack, isShuffle, shuffleOrder, selectTrack, loadTrack]);

  const handlePrevTrack = useCallback(() => {
    const queue = displayTracks.length > 0 ? displayTracks : tracks;
    if (queue.length === 0) return;
    // If track has been playing for more than 3 seconds, rewind to beginning
    if (audioCurrentTimeSec > 3) {
      seekToSeconds(0);
      return;
    }

    const currentIdx = queue.findIndex((t) => isSameTrack(t, activeTrack));
    const prevIndex = ((currentIdx >= 0 ? currentIdx : 0) - 1 + queue.length) % queue.length;
    const prevTrk = queue[prevIndex];
    selectTrack(prevTrk);
    loadTrackAudio(prevTrk, true);
  }, [displayTracks, tracks, activeTrack.id, audioCurrentTimeSec, seekToSeconds, selectTrack, loadTrack]);

  // Keyboard Shortcuts: Space (Play/Pause), ArrowRight (Next), ArrowLeft (Prev)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
        return;
      }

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
        setIsLogoutConfirmOpen(false);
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
        showQueueFeedback(`Added to ${name}`);
      },
      removeFromPlaylist: (playlistId, track) => {
        removeTrackFromPlaylist(playlistId, track.id);
        const name = playlists.find((p) => p.id === playlistId)?.name || 'playlist';
        showQueueFeedback(`Removed from ${name}`);
      },
      createPlaylist: (name, firstTrack) => {
        const id = createPlaylist(name, firstTrack);
        showQueueFeedback(firstTrack ? `Created "${name.trim()}" with 1 song` : `Created "${name.trim()}"`);
        return id;
      },
      isLiked,
      toggleLike: (track) => {
        const wasLiked = isLiked(track.id);
        toggleLike(track);
        showQueueFeedback(wasLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs');
      },
      addToQueue: handleAddToQueue,
      openArtist: (artistName, track) => {
        leaveSettingsRef.current();
        handleOpenArtistPage(artistName, track);
      },
    }),
    [playlists, addTrackToPlaylist, removeTrackFromPlaylist, createPlaylist, isLiked, toggleLike, handleAddToQueue, handleOpenArtistPage, showQueueFeedback]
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

  const isFriendMode = isFriendSyncConnected && activeAlbum === 'friend';
  const displayCurrentTimeMs = isFriendMode
    ? (isPlaying && audioCurrentTimeSec > 0 && Math.abs(audioCurrentTimeSec * 1000 - friendLiveProgressMs) < 2500
        ? audioCurrentTimeSec * 1000
        : friendLiveProgressMs)
    : audioCurrentTimeSec * 1000;
  const displayDurationMs = (isFriendMode && friendPlayback?.track?.durationMs)
    ? friendPlayback.track.durationMs
    : (activeTrack.durationMs > 0 ? activeTrack.durationMs : (audioDurationSec > 0 ? audioDurationSec * 1000 : 238000));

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
          else handleOpenArtistPage(id.replace(/^online-artist-/, ''));
          break;
        }
        case 'album': {
          const id = r.id || '';
          const demoAlbum = DEMO ? nth(DEMO_ALBUMS, id) || demoAlbumById(id) : null;
          if (demoAlbum) {
            openAlbumItem(demoAlbumPinnedItem(demoAlbum));
          } else if (/^\d+$/.test(id)) {
            const songs = await fetchAlbumTracks(id).catch(() => []);
            const first = songs[0];
            if (first) {
              openAlbumItem({
                id: `online-album-${id}`,
                name: first.album,
                artist: first.artist,
                albumTitle: first.album,
                year: first.year,
                imageUrl: first.coverUrl,
                collectionId: Number(id),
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
      {/* Subtle Film-Grain Noise Texture across the Unified Canvas & Ambient Glows */}
      <div className="fixed inset-0 kasatune-grain pointer-events-none z-0" aria-hidden="true" />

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
        liveTracks={liveTracks}
        isLoadingLive={isLoadingLive}
        onSelectTrack={handleSelectTrack}
        activeTrackId={activeTrack.id}
        isLikedTrack={isLiked}
        onToggleLikeTrack={toggleLike}
        onAddToQueue={handleAddToQueue}
        authUser={authUser}
        onAccountLogout={() => setIsLogoutConfirmOpen(true)}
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
                  <span className="text-[15px] font-medium text-[var(--k-ink)]">Buat playlist</span>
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
                          src={srv.imageUrl}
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
          className={`flex-1 h-full min-w-0 overflow-hidden transition-[padding] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isDesktopDrawerOpen ? 'lg:pr-[392px] xl:pr-[416px]' : 'lg:pr-0'
          } ${mobileView === 'sidebar' ? 'hidden md:block' : 'block'}`}
        >
          {/* Mobile Dedicated Views or Expanded Desktop Focus Lyrics View */}
          {mobileView === 'lyrics' ? (
            <div className="lg:hidden h-full p-2.5 pb-20">
              <DynamicLyrics
                lyrics={lyrics}
                plainLyrics={plainLyrics}
                currentProgressMs={displayCurrentTimeMs}
                colors={albumColors}
                isLoading={isLoadingSong}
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
                isShuffle={isShuffle}
                isTrackCached={isTrackCached}
                onPlayQueuedTrack={handlePlayQueuedTrack}
                onRemoveQueuedTrack={handleRemoveQueuedTrack}
                onMoveQueuedTrack={handleMoveQueuedTrack}
                onClearQueue={handleClearQueue}
                onSelectUpcomingTrack={handleSelectTrack}
              />
            </div>
          ) : showLyrics && isLyricsExpanded ? (
            <div className="hidden lg:block h-full max-w-[1060px] mx-auto px-6 pt-3 pb-24">
              <DynamicLyrics
                lyrics={lyrics}
                plainLyrics={plainLyrics}
                currentProgressMs={displayCurrentTimeMs}
                colors={albumColors}
                isLoading={isLoadingSong}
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
              onLogout={() => setIsLogoutConfirmOpen(true)}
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
              query={exploreQuery}
              genre={exploreGenre}
              onQueryChange={setExploreQuery}
              onGenreChange={setExploreGenre}
              activeTrack={activeTrack}
              isPlaying={isPlaying}
              onSelectTrack={(trk, list) => {
                setExploreList(list);
                handleSelectTrack(trk);
              }}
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
              errorMessage={homeError}
              userName={authUser.name}
              listenedSeconds={listeningStats.totalSeconds}
              artistListeningSec={listeningStats.byArtist}
              pinnedServers={pinnedServers}
              onSelectArtist={(srv) => {
                handleSelectAlbum(srv.id as AlbumFilterType, srv);
                setMobileView('player');
              }}
              onSelectArtistByName={(artistName, trk) => handleOpenArtistPage(artistName, trk)}
              onOpenAddArtist={() => setIsAddArtistModalOpen(true)}
              activeTrack={activeTrack}
              isPlaying={isPlaying}
              onSelectTrack={(trk, list) => {
                setHomePlaybackList(list);
                handleSelectTrack(trk);
              }}
              onTogglePlay={togglePlay}
              onRefresh={() => loadHomeFeed(true)}
              isLikedTrack={isLiked}
              onToggleLikeTrack={toggleLike}
              playlists={playlists}
              likedCount={likedTrackIds.length}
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
              onSelectTrack={handleSelectTrack}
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
                  liveProgressMs={friendLiveProgressMs}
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
              onDeletePlaylist={(id) => {
                const name = playlists.find((p) => p.id === id)?.name;
                deletePlaylist(id);
                handleSelectAlbum('playlists');
                if (name) showQueueFeedback(`Deleted "${name}"`);
              }}
            />
          )}
        </div>

        {/* Desktop Slide-Over Glass Drawer (Now Playing / Docked Lyrics / Queue) */}
        <AnimatePresence>
          {isDesktopDrawerOpen && (
            <motion.div
              key="desktop-right-drawer"
              initial={{ opacity: 0, x: 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 280, damping: 28, mass: 0.9 }}
              className="hidden lg:block fixed top-[78px] right-5 bottom-[96px] w-[355px] xl:w-[380px] z-40"
            >
              {showNowPlaying && (
                <NowPlayingPanel
                  activeTrack={activeTrack}
                  colors={albumColors}
                  isPlaying={isPlaying}
                  isLiked={isLiked(activeTrack.id)}
                  onToggleLike={() => toggleLike(activeTrack)}
                  lyrics={lyrics}
                  plainLyrics={plainLyrics}
                  currentProgressMs={displayCurrentTimeMs}
                  isLoadingLyrics={isLoadingSong}
                  onSeekMs={handleSeekFromLyrics}
                  onExpandLyrics={() => {
                    setIsLyricsExpanded(false);
                    setRightPanelMode('lyrics');
                  }}
                  onOpenQueue={() => setRightPanelMode('queue')}
                  onClose={() => setRightPanelMode(null)}
                  queueCount={manualQueue.length}
                  upcomingTracks={upcomingAutoTracks}
                  onSelectUpcomingTrack={handleSelectTrack}
                  onAddToQueue={handleAddToQueue}
                  onSelectArtist={(artistName, trk) => handleOpenArtistPage(artistName, trk || activeTrack)}
                />
              )}

              {showLyrics && (
                <DynamicLyrics
                  lyrics={lyrics}
                  plainLyrics={plainLyrics}
                  currentProgressMs={displayCurrentTimeMs}
                  colors={albumColors}
                  isLoading={isLoadingSong}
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
                  isShuffle={isShuffle}
                  isTrackCached={isTrackCached}
                  onPlayQueuedTrack={handlePlayQueuedTrack}
                  onRemoveQueuedTrack={handleRemoveQueuedTrack}
                  onMoveQueuedTrack={handleMoveQueuedTrack}
                  onClearQueue={handleClearQueue}
                  onSelectUpcomingTrack={handleSelectTrack}
                  onClose={() => setRightPanelMode(null)}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Queue Feedback Toast */}
      {queueToast && (
        <div
          role="status"
          className="k-fade-in fixed bottom-[calc(136px+env(safe-area-inset-bottom))] md:bottom-24 left-1/2 -translate-x-1/2 z-[85] px-4 py-2.5 rounded-full bg-[var(--k-ink)] text-[var(--k-canvas)] text-[13px] font-medium max-w-[88vw] truncate pointer-events-none shadow-[0_12px_30px_-10px_rgba(0,0,0,0.6)]"
        >
          {queueToast}
        </div>
      )}

      {/* 3. Ultra-Slim Floating Glass Player Pill */}
      <PlayerBar
        trackTitle={activeTrack.title}
        artistName={activeTrack.artist}
        albumName={activeTrack.album}
        albumImageUrl={activeTrack.coverUrl}
        currentTimeSec={displayCurrentTimeMs / 1000}
        durationSec={displayDurationMs / 1000}
        bpm={activeTrack.bpm}
        mood={activeTrack.mood}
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
            lyrics={lyrics}
            plainLyrics={plainLyrics}
            currentProgressMs={displayCurrentTimeMs}
            colors={albumColors}
            isLoading={isLoadingSong}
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
            isShuffle={isShuffle}
            isTrackCached={isTrackCached}
            onPlayQueuedTrack={handlePlayQueuedTrack}
            onRemoveQueuedTrack={handleRemoveQueuedTrack}
            onMoveQueuedTrack={handleMoveQueuedTrack}
            onClearQueue={handleClearQueue}
            onSelectUpcomingTrack={handleSelectTrack}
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
            showQueueFeedback('Playlist diperbarui');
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
            showQueueFeedback('Playlist dibuat');
          }}
        />
      ) : null}
      {/* 6. Logout Validation Confirmation Alert */}
      {isLogoutConfirmOpen && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[95] flex items-center justify-center p-4"
          onClick={() => setIsLogoutConfirmOpen(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
            aria-describedby="logout-confirm-desc"
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0C0C0F]/95 border border-white/[0.08] rounded-3xl max-w-sm w-full p-6 space-y-5 shadow-2xl"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-2xl bg-[#FF5E2B]/15 border border-[#FF5E2B]/30 flex items-center justify-center text-[#FF5E2B]">
                <LogOut className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 id="logout-confirm-title" className="text-base font-bold text-[#FAFAFA] tracking-tight pt-1">
                Log out of Kasatune?
              </h3>
              <p id="logout-confirm-desc" className="text-xs text-[#8E8E93] leading-relaxed">
                You're logged in as <strong className="text-[#FAFAFA] font-semibold">{authUser.name}</strong> ({authUser.email}). Your artists, liked songs and listening stats stay saved for next time.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsLogoutConfirmOpen(false)}
                className="h-10 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-semibold text-[#FAFAFA] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLogoutConfirmOpen(false);
                  pause();
                  flushAndLogout();
                }}
                aria-label="Confirm log out"
                className="h-10 px-4 rounded-xl bg-[#FF5E2B] hover:bg-[#FF7A4F] text-[#050507] text-xs font-semibold transition-colors"
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      )}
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
    return <Ui8KitPage theme={theme} onChangeTheme={setTheme} />;
  }

  if (isCheckingSession) {
    return (
      <div className="h-[100dvh] w-full bg-[#0B0B0C] text-[#9A9288] flex items-center justify-center text-xs">
        Loading…
      </div>
    );
  }

  if (!authUser || authRoute) {
    return (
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
