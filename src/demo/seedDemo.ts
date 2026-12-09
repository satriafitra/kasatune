/**
 * Writes the demo account's library into localStorage before the app mounts,
 * so every showcase load starts from the same, complete state.
 */

import { DEMO_USER } from './demoMode';
import { DEMO_LIKED, DEMO_NOW_PLAYING, DEMO_PINNED, DEMO_PLAYLISTS, DEMO_QUEUE, DEMO_ARTISTS } from './demoData';

export function seedDemoStorage() {
  const email = DEMO_USER.email;
  const k = (base: string) => `${base}::${email}`;
  const set = (key: string, value: unknown) => {
    try {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    } catch {}
  };

  set(k('kasatune_pinned_artists_v4'), DEMO_PINNED);
  set(k('kasatune_queue_v1'), DEMO_QUEUE);
  set(k('kasatune_playlists_v1'), DEMO_PLAYLISTS);
  set(k('kasatune_user_custom_playlist'), {
    id: 'my-playlist',
    name: 'Liked Songs',
    description: 'Songs you hearted, all in one place.',
    coverUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80',
    likedTrackIds: DEMO_LIKED.map((t) => t.id),
    savedOnlineTracks: Object.fromEntries(DEMO_LIKED.map((t) => [t.id, t])),
    updatedAt: Date.now(),
  });
  set(k('kasatune_listening_stats_v1'), {
    totalSeconds: 48 * 3600 + 23 * 60,
    byArtist: Object.fromEntries(
      DEMO_ARTISTS.map((a, i) => [a.name.toLowerCase(), Math.round((9 - i) * 3600 * 0.9 + i * 420)])
    ),
  });
  set(k('kasatune_saved_track'), DEMO_NOW_PLAYING);
  set(k('kasatune_saved_track_id'), DEMO_NOW_PLAYING.id);
  set(k('kasatune_saved_playtime'), '64');
  set(k('kasatune_active_album'), 'home');
  set(k('kasatune_is_friend_connected'), 'false');
  try {
    localStorage.removeItem(k('kasatune_active_entity'));
  } catch {}
}
