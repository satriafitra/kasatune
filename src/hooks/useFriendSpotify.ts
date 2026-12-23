/**
 * Custom Hook: useFriendSpotify
 * Real-time detection and playtime synchronization with friend's Spotify account
 * Dual Engine:
 * 1. Discord Presence (Lanyard API + WebSocket) - 100% Real-Time & Free (No Spotify Premium required!)
 * 2. Go Backend Hub & Spotify Web API (Client ID: 272c12f48c18494fb5ac490cd10a8b2b)
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { GO_BACKEND_URL } from '../api/backend';
import { buildStreamUrl } from '../api/liveSearch';
import { LIBRARY_TRACKS } from '../data/library';
import { friendClock } from '../utils/clock';
import { DEMO } from '../demo/demoMode';
import { DEMO_FRIENDS, DEMO_FRIEND_TRACK } from '../demo/demoData';


function findLocalTrackMatch(songTitle: string, songArtist: string, trackId?: string) {
  const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const cTitle = clean(songTitle || '');
  const cArtist = clean(songArtist || '');

  return LIBRARY_TRACKS.find((t) => {
    if (trackId && t.id === trackId) return true;
    const tTitle = clean(t.title || '');
    const tArtist = clean(t.artist || '');

    // Exact title match:
    if (tTitle.length > 1 && tTitle === cTitle) {
      if (!cArtist || !tArtist || tArtist.includes(cArtist) || cArtist.includes(tArtist)) {
        return true;
      }
    }

    // Both artist and title match:
    const artistMatch = tArtist && cArtist && (tArtist.includes(cArtist) || cArtist.includes(tArtist));
    if (artistMatch && tTitle.length > 1 && cTitle.length > 1) {
      if (tTitle.includes(cTitle) || cTitle.includes(tTitle)) return true;
    }

    return false;
  });
}

// Optional Go backend (Spotify friend hub). Discord presence via Lanyard works without it.
const API_BASE = GO_BACKEND_URL || '';
const DEFAULT_CLIENT_ID = '272c12f48c18494fb5ac490cd10a8b2b';

export interface FriendTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  coverUrl: string;
  durationMs: number;
  spotifyUrl: string;
  previewUrl?: string;
  syncedLyrics?: string;
}

export interface FriendPlaybackState {
  isConnected: boolean;
  isPlaying: boolean;
  progressMs: number;
  timestamp: number;
  deviceName: string;
  deviceType: string;
  track: FriendTrack | null;
  simulated: boolean;
  friendName: string;
  friendUsername?: string;
  avatarUrl?: string;
  playlistName: string;
  clientId: string;
}

export interface DiscordFriendPreset {
  id: string;
  name: string;
  username: string;
  tag: string;
  avatarUrl: string;
}

const REAL_FRIENDS: DiscordFriendPreset[] = [
  {
    id: '519781597155950602',
    name: 'Len',
    username: 'funja',
    tag: 'Friend B (Active)',
    avatarUrl: 'https://cdn.discordapp.com/avatars/519781597155950602/80e5c9286fadd38829ddb29d97cccf57.png',
  },
  {
    id: '759609270974414848',
    name: 'JuraganBengkel',
    username: 'deriana_',
    tag: 'Friend A',
    avatarUrl: 'https://cdn.discordapp.com/avatars/759609270974414848/a_684063b40cb4d9f4d546b0d17220b8d6.png',
  },
  {
    id: '852533226252664852',
    name: 'NeoNekooo',
    username: 'syrelg',
    tag: 'Friend C',
    avatarUrl: 'https://cdn.discordapp.com/avatars/852533226252664852/ccd7e944a2e26c2f42ad76153ab06877.png',
  },
];

export interface FriendLiveInfo {
  isListening: boolean;
  song?: string;
  artist?: string;
  album?: string;
}

function getSpotifyRedirectUri() {
  const port = window.location.port || '5174';
  if (port === '5173') {
    return 'http://127.0.0.1:5173';
  }
  return 'http://127.0.0.1:5174';
}

const setLiveProgressMs = friendClock.set;
const LANYARD = 'https://api.lanyard.rest/v1/users';
const FRIENDS_POLL_MS = 15_000;
// The socket pushes every change; REST only covers for it while it is down
const FALLBACK_POLL_MS = 5_000;
const CLOCK_TICK_MS = 250;
const INTRO_MS = 8000;

/** `enabled`: nothing is fetched until the Live screen or the sync is in use. */
function useRealFriendSpotify(enabled: boolean) {
  const [playbackState, setPlaybackState] = useState<FriendPlaybackState | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Friend Discord ID for Lanyard Real-Time Broadcast (Default: Friend B - Len)
  const [discordUserId, setDiscordUserIdState] = useState<string>(() => {
    return localStorage.getItem('kasatune_discord_user_id') || '519781597155950602';
  });

  // Live status map for all known friends
  const [friendsLiveMap, setFriendsLiveMap] = useState<Record<string, FriendLiveInfo>>({});

  const setDiscordUserId = useCallback((id: string) => {
    const cleaned = id.trim();
    setDiscordUserIdState(cleaned);
    if (cleaned) {
      localStorage.setItem('kasatune_discord_user_id', cleaned);
    } else {
      localStorage.removeItem('kasatune_discord_user_id');
    }
  }, []);

  // Poll status for all known friends periodically so UI shows live status indicators
  useEffect(() => {
    if (!enabled) return;
    const pollAllFriends = async () => {
      if (document.hidden) return;
      const results: Record<string, FriendLiveInfo> = {};
      await Promise.all(
        KNOWN_FRIENDS.map(async (friend) => {
          try {
            const res = await fetch(`${LANYARD}/${friend.id}`);
            if (res.ok) {
              const j = await res.json();
              if (j.success && j.data) {
                const sp = j.data.spotify;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const act = j.data.activities?.find((a: any) => a.name === 'Spotify');
                const isListening = Boolean(j.data.listening_to_spotify || act);
                results[friend.id] = {
                  isListening,
                  song: sp?.song || act?.details,
                  artist: sp?.artist || act?.state,
                  album: sp?.album || act?.assets?.large_text,
                };
              }
            }
          } catch {
            // Ignore individual fetch failure
          }
        })
      );
      setFriendsLiveMap(results);
    };

    pollAllFriends();
    const interval = setInterval(pollAllFriends, FRIENDS_POLL_MS);
    return () => clearInterval(interval);
  }, [enabled]);

  const lastFetchTimeRef = useRef<number>(Date.now());
  const baseProgressRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);
  // A song caught in its first seconds plays from 0:00, and stays that far behind
  const introRef = useRef<{ key: string; offsetMs: number }>({ key: '', offsetMs: 0 });
  const isUsingLanyardRef = useRef<boolean>(false);

  // 1. Fetch friend's real-time now-playing state from Go Backend Hub
  const fetchNowPlaying = useCallback(async () => {
    if (isUsingLanyardRef.current) return; // Prioritize live Discord presence if active
    if (!API_BASE) {
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/spotify/friend/now-playing`);
      if (!res.ok) {
        throw new Error(`Failed to fetch friend playback: ${res.status}`);
      }
      const json = await res.json();
      if (json.success && json.data) {
        const data: FriendPlaybackState = json.data;
        setPlaybackState(data);
        baseProgressRef.current = data.progressMs || 0;
        lastFetchTimeRef.current = Date.now();
        isPlayingRef.current = Boolean(data.isPlaying);
        setLiveProgressMs(data.progressMs || 0);
        setError(null);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const currentFriendIdRef = useRef<string>(discordUserId);
  useEffect(() => {
    currentFriendIdRef.current = discordUserId;
  }, [discordUserId]);

  // 2. Lanyard Real-Time Discord Activity Engine (WebSocket + REST Polling)
  useEffect(() => {
    if (!discordUserId || !enabled) {
      isUsingLanyardRef.current = false;
      return;
    }

    // Immediately reset progress clock so previous friend's playtime does not contaminate new friend
    setLiveProgressMs(0);
    baseProgressRef.current = 0;

    let ws: WebSocket | null = null;
    let heartbeatTimer: any = null;
    let pollInterval: any = null;
    let isSubscribed = true;

    // Process incoming Lanyard Spotify payload
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const processLanyardPayload = async (d: any) => {
      if (!isSubscribed) return;

      // Extract from raw Discord activity (most reliable & instant) or d.spotify
      const act = d?.activities?.find((a: any) => a.name === 'Spotify' || a.id?.startsWith('spotify'));
      const sp = d?.spotify;

      if (act || (d && d.listening_to_spotify && sp)) {
        isUsingLanyardRef.current = true;
        const songTitle = act ? act.details : sp.song;
        const songArtist = act ? act.state : sp.artist;
        const songAlbum = act ? (act.assets?.large_text || act.details) : sp.album;
        const trackId = act ? (act.sync_id || 'live-track') : sp.track_id;

        let coverUrl = sp?.album_art_url || '';
        if (!coverUrl && act?.assets?.large_image) {
          const raw = act.assets.large_image.replace('spotify:', '');
          coverUrl = `https://i.scdn.co/image/${raw}`;
        }

        const timestamps = act?.timestamps || sp?.timestamps;
        const startMs = timestamps?.start || Date.now();
        const localMatch = findLocalTrackMatch(songTitle, songArtist, trackId);
        const durationMs = timestamps?.end ? timestamps.end - startMs : localMatch?.durationMs || 0;
        const rawProgressMs = Math.max(0, Math.min(durationMs || Infinity, Date.now() - startMs));
        const introKey = `${trackId}:${startMs}`;
        if (introRef.current.key !== introKey) {
          introRef.current = { key: introKey, offsetMs: rawProgressMs < INTRO_MS ? rawProgressMs : 0 };
        }
        const currentProgressMs = Math.max(0, rawProgressMs - introRef.current.offsetMs);
        const previewUrl = localMatch?.previewUrl || buildStreamUrl(songArtist.split(';')[0].trim(), songTitle, durationMs);

        const friendTrack: FriendTrack = {
          id: trackId,
          title: songTitle,
          artist: songArtist,
          album: songAlbum,
          coverUrl: coverUrl,
          durationMs: durationMs,
          spotifyUrl: `https://open.spotify.com/track/${trackId}`,
          previewUrl: previewUrl,
        };

        const avatarHash = d?.discord_user?.avatar;
        const userId = d?.discord_user?.id;
        const avatarUrl = avatarHash && userId
          ? `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${avatarHash.startsWith('a_') ? 'gif' : 'png'}`
          : undefined;

        const state: FriendPlaybackState = {
          isConnected: true,
          isPlaying: true,
          progressMs: currentProgressMs,
          timestamp: Date.now(),
          deviceName: 'Spotify on Desktop (Discord Live)',
          deviceType: 'Computer',
          friendName: d.discord_user?.global_name || d.discord_user?.username || 'Len',
          friendUsername: d.discord_user?.username,
          avatarUrl: avatarUrl,
          playlistName: 'Discord Live Session',
          clientId: DEFAULT_CLIENT_ID,
          simulated: false,
          track: friendTrack,
        };

        setPlaybackState(state);
        baseProgressRef.current = currentProgressMs;
        lastFetchTimeRef.current = Date.now();
        isPlayingRef.current = true;
        setLiveProgressMs(currentProgressMs);
        setError(null);
        setIsLoading(false);
      } else {
        // Condition 2: Friend Paused / Idle on Spotify (preserve current track & progress if paused)
        isUsingLanyardRef.current = true;
        const friendName = d?.discord_user?.global_name || d?.discord_user?.username || 'Friend';
        const avatarHash = d?.discord_user?.avatar;
        const userId = d?.discord_user?.id;
        const avatarUrl = avatarHash && userId
          ? `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${avatarHash.startsWith('a_') ? 'gif' : 'png'}`
          : undefined;

        setPlaybackState((prev) => {
          // Only preserve paused state if it's the same friend (prevents friend A's song from sticking to friend B)
          if (prev?.track && d?.discord_user?.id === currentFriendIdRef.current) {
            return {
              ...prev,
              isPlaying: false,
              friendName,
              avatarUrl,
              deviceName: 'Spotify (Paused)',
            };
          }

          return {
            isConnected: true,
            isPlaying: false,
            progressMs: 0,
            timestamp: Date.now(),
            deviceName: 'Spotify (Standby)',
            deviceType: 'Computer',
            friendName: friendName,
            friendUsername: d?.discord_user?.username,
            avatarUrl: avatarUrl,
            playlistName: 'Discord Standby',
            clientId: DEFAULT_CLIENT_ID,
            simulated: false,
            track: null,
          };
        });
        isPlayingRef.current = false;
        setIsLoading(false);
      }
    };

    // REST Polling as fallback
    const pollLanyard = async () => {
      try {
        const res = await fetch(`${LANYARD}/${discordUserId}`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            await processLanyardPayload(json.data);
          }
        }
      } catch {
        // Ignore poll error
      } finally {
        if (isSubscribed) setIsLoading(false);
      }
    };

    pollLanyard();
    pollInterval = setInterval(() => {
      if (ws?.readyState !== WebSocket.OPEN) pollLanyard();
    }, FALLBACK_POLL_MS);

    // WebSocket Connection
    try {
      ws = new WebSocket('wss://api.lanyard.rest/socket');

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.op === 1) {
            // Hello -> Send Initialize Subscribe
            ws?.send(
              JSON.stringify({
                op: 2,
                d: { subscribe_to_id: discordUserId },
              })
            );

            // Heartbeat
            if (msg.d?.heartbeat_interval) {
              heartbeatTimer = setInterval(() => {
                if (ws?.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({ op: 3 }));
                }
              }, msg.d.heartbeat_interval);
            }
          } else if (msg.op === 0 && msg.d) {
            processLanyardPayload(msg.d);
          }
        } catch {
          // Skip
        }
      };

      ws.onerror = () => {
        // WebSocket error -> polling continues
      };
    } catch {
      // WS unsupported
    }

    return () => {
      isSubscribed = false;
      if (pollInterval) clearInterval(pollInterval);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (ws) ws.close();
    };
  }, [discordUserId, enabled]);

  // 3. High-precision SSE from Go Backend if not using Discord Lanyard
  useEffect(() => {
    let eventSource: EventSource | null = null;
    if (!API_BASE || !enabled) return;
    try {
      eventSource = new EventSource(`${API_BASE}/api/spotify/friend/events`);

      eventSource.onmessage = (event) => {
        if (isUsingLanyardRef.current) return;
        try {
          const data: FriendPlaybackState = JSON.parse(event.data);
          if (data && data.track) {
            setPlaybackState(data);
            baseProgressRef.current = data.progressMs || 0;
            lastFetchTimeRef.current = Date.now();
            isPlayingRef.current = Boolean(data.isPlaying);
            setLiveProgressMs(data.progressMs || 0);
          }
        } catch {
          // JSON parse skip
        }
      };

      eventSource.onerror = () => {
        if (eventSource) eventSource.close();
      };
    } catch {
      // EventSource unsupported
    }

    return () => {
      if (eventSource) eventSource.close();
    };
  }, [enabled]);

  // 4. High-precision interpolated client-side playtime clock (advances ONLY if playing)
  const friendDurationMs = playbackState?.track?.durationMs || 0;
  const hasFriendTrack = Boolean(playbackState?.track);
  useEffect(() => {
    if (!enabled || !hasFriendTrack) return;
    const timer = setInterval(() => {
      if (!isPlayingRef.current) return setLiveProgressMs(baseProgressRef.current);
      const ms = baseProgressRef.current + Date.now() - lastFetchTimeRef.current;
      setLiveProgressMs(friendDurationMs > 0 ? Math.min(friendDurationMs, ms) : ms);
    }, CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, [enabled, hasFriendTrack, friendDurationMs]);

  // 5. Optional Go backend: regular polling
  useEffect(() => {
    if (!API_BASE || !enabled) return;
    fetchNowPlaying();
    const poll = setInterval(fetchNowPlaying, 1000);
    return () => clearInterval(poll);
  }, [fetchNowPlaying, enabled]);

  // 6. Catch OAuth authorization code callback (?code=...) on boot
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');

    if (code && API_BASE) {
      setIsConnecting(true);
      const redirectUri = getSpotifyRedirectUri();

      window.history.replaceState({}, document.title, window.location.pathname);

      fetch(`${API_BASE}/api/spotify/auth/exchange`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, redirectUri }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            fetchNowPlaying();
          } else {
            setError(data.message || 'Spotify login failed');
          }
        })
        .catch((err) => {
          setError(err.message || 'Failed to exchange authorization code');
        })
        .finally(() => {
          setIsConnecting(false);
        });
    }
  }, [fetchNowPlaying]);

  // 7. Real-Time Friend Remote Actions
  const toggleFriendPlayback = useCallback(async () => {
    if (!API_BASE) return;
    try {
      const res = await fetch(`${API_BASE}/api/spotify/friend/toggle`, { method: 'POST' });
      const json = await res.json();
      if (json.success && json.data) {
        setPlaybackState(json.data);
        isPlayingRef.current = Boolean(json.data.isPlaying);
        baseProgressRef.current = json.data.progressMs || 0;
        lastFetchTimeRef.current = Date.now();
        setLiveProgressMs(json.data.progressMs || 0);
      }
    } catch {
      // Toggle failure
    }
  }, []);

  const pauseFriendPlayback = useCallback(async () => {
    if (!API_BASE) return;
    try {
      const res = await fetch(`${API_BASE}/api/spotify/friend/pause`, { method: 'POST' });
      const json = await res.json();
      if (json.success && json.data) {
        setPlaybackState(json.data);
        isPlayingRef.current = false;
        baseProgressRef.current = json.data.progressMs || 0;
        lastFetchTimeRef.current = Date.now();
        setLiveProgressMs(json.data.progressMs || 0);
      }
    } catch {
      // Pause failure
    }
  }, []);

  const playFriendPlayback = useCallback(async () => {
    if (!API_BASE) return;
    try {
      const res = await fetch(`${API_BASE}/api/spotify/friend/play`, { method: 'POST' });
      const json = await res.json();
      if (json.success && json.data) {
        setPlaybackState(json.data);
        isPlayingRef.current = true;
        baseProgressRef.current = json.data.progressMs || 0;
        lastFetchTimeRef.current = Date.now();
        setLiveProgressMs(json.data.progressMs || 0);
      }
    } catch {
      // Play failure
    }
  }, []);

  const seekFriendPlayback = useCallback(async (positionMs: number) => {
    if (!API_BASE) return;
    try {
      const res = await fetch(`${API_BASE}/api/spotify/friend/seek?position_ms=${positionMs}`, {
        method: 'POST',
      });
      const json = await res.json();
      if (json.success && json.data) {
        setPlaybackState(json.data);
        baseProgressRef.current = json.data.progressMs || 0;
        lastFetchTimeRef.current = Date.now();
        setLiveProgressMs(json.data.progressMs || 0);
      }
    } catch {
      // Seek failure
    }
  }, []);

  // Connect Friend Spotify (Redirects to Spotify OAuth)
  const connectSpotify = useCallback(() => {
    const clientId = playbackState?.clientId || DEFAULT_CLIENT_ID;
    const redirectUri = encodeURIComponent(getSpotifyRedirectUri());
    const scopes = encodeURIComponent(
      'user-read-currently-playing user-read-playback-state user-read-recently-played'
    );
    const authUrl = `https://accounts.spotify.com/authorize?response_type=code&client_id=${clientId}&scope=${scopes}&redirect_uri=${redirectUri}&show_dialog=true`;

    window.location.href = authUrl;
  }, [playbackState?.clientId]);

  return {
    playbackState,
    isLoading,
    isConnecting,
    error,
    discordUserId,
    setDiscordUserId,
    friendsLiveMap,
    fetchNowPlaying,
    connectSpotify,
    toggleFriendPlayback,
    pauseFriendPlayback,
    playFriendPlayback,
    seekFriendPlayback,
  };
}

export const KNOWN_FRIENDS: DiscordFriendPreset[] = DEMO ? DEMO_FRIENDS : REAL_FRIENDS;

/** Showcase mode: a fictional friend who is always mid-song. */
function useDemoFriendSpotify(_enabled: boolean): ReturnType<typeof useRealFriendSpotify> {
  const t = DEMO_FRIEND_TRACK;
  const startedAtRef = useRef(Date.now() - 52_000);
  const [isPlaying, setIsPlaying] = useState(true);
  const pausedAtRef = useRef<number | null>(null);

  const [discordUserId, setDiscordUserIdState] = useState(DEMO_FRIENDS[0].id);

  useEffect(() => {
    setLiveProgressMs(52_000);
    const timer = setInterval(() => {
      if (pausedAtRef.current !== null) return;
      const ms = (Date.now() - startedAtRef.current) % t.durationMs;
      setLiveProgressMs(ms);
    }, 200);
    return () => clearInterval(timer);
  }, [t.durationMs]);

  const friend = DEMO_FRIENDS.find((x) => x.id === discordUserId) || DEMO_FRIENDS[0];
  const playbackState: FriendPlaybackState = {
    isConnected: true,
    isPlaying,
    progressMs: friendClock.get(),
    timestamp: Date.now(),
    deviceName: 'MacBook Pro',
    deviceType: 'Computer',
    track: {
      id: t.id,
      title: t.title,
      artist: t.artist,
      album: t.album,
      coverUrl: t.coverUrl,
      durationMs: t.durationMs,
      spotifyUrl: '',
      syncedLyrics: t.syncedLyrics,
    },
    simulated: true,
    friendName: friend.name,
    friendUsername: friend.username,
    avatarUrl: friend.avatarUrl,
    playlistName: 'Night Drive',
    clientId: 'demo',
  };

  const toggle = async () => {
    if (pausedAtRef.current === null) {
      pausedAtRef.current = Date.now();
      setIsPlaying(false);
    } else {
      startedAtRef.current += Date.now() - pausedAtRef.current;
      pausedAtRef.current = null;
      setIsPlaying(true);
    }
  };
  const noop = async () => {};

  return {
    playbackState,
    isLoading: false,
    isConnecting: false,
    error: null,
    discordUserId,
    setDiscordUserId: (id: string) => setDiscordUserIdState(id),
    friendsLiveMap: {
      [DEMO_FRIENDS[0].id]: { isListening: true, song: t.title, artist: t.artist, album: t.album },
      [DEMO_FRIENDS[1].id]: { isListening: false },
      [DEMO_FRIENDS[2].id]: { isListening: false },
    },
    fetchNowPlaying: noop,
    connectSpotify: noop,
    toggleFriendPlayback: toggle,
    pauseFriendPlayback: noop,
    playFriendPlayback: noop,
    seekFriendPlayback: noop,
  } as unknown as ReturnType<typeof useRealFriendSpotify>;
}

export const useFriendSpotify = DEMO ? useDemoFriendSpotify : useRealFriendSpotify;
