/**
 * Demo catalog for showcase mode (UI8 / Figma captures).
 *
 * Every artist, album, song title and lyric here is fictional and was written
 * for Kasatune. Photos are Unsplash images (free to use under the Unsplash
 * License). Nothing in this file refers to a real recording.
 */

import type { BackendRadioheadTrack } from '../api/backend';
import type { GenreChart, GenreItem, LiveAlbumItem, LiveHomeDiscovery } from '../api/liveSearch';
import type { PinnedServerItem } from '../components/AddAlbumModal';
import type { UserPlaylist } from '../hooks/usePlaylists';

const img = (id: string, w = 600) => `https://images.unsplash.com/photo-${id}?w=${w}&h=${w}&fit=crop&q=80&auto=format`;
const banner = (id: string) => `https://images.unsplash.com/photo-${id}?w=1600&h=900&fit=crop&q=80&auto=format`;

// ---------------------------------------------------------------------------
// Artists
// ---------------------------------------------------------------------------
export interface DemoArtist {
  id: string;
  name: string;
  genre: string;
  portrait: string;
  banner: string;
  listeners: number;
  bio: string;
}

export const DEMO_ARTISTS: DemoArtist[] = [
  { id: 'demo-nova-hale', name: 'Nova Hale', genre: 'Synth-pop', portrait: img('1534528741775-53994a69daeb', 400), banner: banner('1514525253161-7a46d19cd819'), listeners: 4821330, bio: 'Glossy synths, late-night hooks and choruses built for the drive home.' },
  { id: 'demo-ezra-vale', name: 'Ezra Vale', genre: 'Indie Rock', portrait: img('1506794778202-cad84cf45f1d', 400), banner: banner('1501386761578-eac5c94b800a'), listeners: 2310874, bio: 'Warm guitars, honest songwriting and a voice that cracks in the right places.' },
  { id: 'demo-luna-marlowe', name: 'Luna Marlowe', genre: 'Dream Pop', portrait: img('1494790108377-be9c29b29330', 400), banner: banner('1459749411175-04bf5292ceea'), listeners: 3194502, bio: 'Hazy reverb, soft vocals and songs that sound like a summer evening.' },
  { id: 'demo-kai-oduya', name: 'Kai Oduya', genre: 'R&B', portrait: img('1507003211169-0a1dd7228f2d', 400), banner: banner('1493225457124-a3eb161ffa5f'), listeners: 5602118, bio: 'Smooth grooves and velvet harmonies, produced in a one-room studio.' },
  { id: 'demo-midnight-arcade', name: 'Midnight Arcade', genre: 'Synthwave', portrait: img('1539571696357-5a69c17a67c6', 400), banner: banner('1470225620780-dba8ba36b745'), listeners: 1877405, bio: 'Neon arpeggios and retro drum machines for night-time city runs.' },
  { id: 'demo-sora-lind', name: 'Sora Lind', genre: 'Lo-fi', portrait: img('1544005313-94ddf0286df2', 400), banner: banner('1507838153414-b4b713384a76'), listeners: 2950261, bio: 'Dusty piano loops and rainy-window beats to study and unwind to.' },
  { id: 'demo-velvet-static', name: 'The Velvet Static', genre: 'Alt Rock', portrait: img('1500648767791-00dcc994a43e', 400), banner: banner('1516280440614-37939bbacd81'), listeners: 1468093, bio: 'Fuzzed-out riffs and big-room drums from a four-piece on the road.' },
  { id: 'demo-iris-calder', name: 'Iris Calder', genre: 'Acoustic', portrait: img('1531123897727-8f129e1688ce', 400), banner: banner('1487180144351-b8472da7d491'), listeners: 988412, bio: 'Fingerpicked guitar and quiet stories about leaving and coming home.' },
];

// ---------------------------------------------------------------------------
// Albums (artist index, title, year, cover, songs)
// ---------------------------------------------------------------------------
const ALBUM_TABLE: Array<[number, string, number, string, string[]]> = [
  [0, 'Afterglow City', 2026, '1618005182384-a83a8bd57fbe', ['Neon Hearts', 'Midnight Signal', 'Glass Skyline', 'Afterglow']],
  [0, 'Pulse & Paper', 2024, '1557672172-298e090bd0f1', ['Paper Planes at Dawn', 'Static Love', 'Echo Chamber', 'Weightless']],
  [1, 'Long Way North', 2025, '1506905925346-21bda4d32df4', ['Northbound', 'Copper Sun', 'Letters I Never Sent', 'Wildfire Season']],
  [1, 'Basement Tapes', 2023, '1494232410401-ad00d5433cfa', ['Small Town Radio', 'Borrowed Time', 'Rooftop Summer']],
  [2, 'Slow Bloom', 2026, '1579546929518-9e396f3cc809', ['Lavender Haze Club', 'Velvet Moon', 'Ocean in a Jar', 'Slow Bloom']],
  [3, 'Golden Hour Sessions', 2025, '1550859492-d5da9d8e45f3', ['Honey & Smoke', 'Call Me Later', 'Sunday Drive', 'Slow Dance in the Kitchen']],
  [4, 'Outrun Tonight', 2024, '1614850523459-c2f4c699c52e', ['Highway 88', 'Chrome Dreams', 'Laser Tag Romance', 'Last Arcade']],
  [5, 'Rain on Repeat', 2026, '1470071459604-3b5ec3a7fe05', ['Morning Coffee', 'Window Seat', 'Rain on Repeat', 'Library Hours']],
  [5, 'Night Study', 2025, '1519681393784-d120267933ba', ['Starlit Notes', 'Quiet Streets', 'Sleepy Keys']],
  [6, 'Loud Little Hearts', 2025, '1541701494587-cb58502866ab', ['Fuzz Machine', 'Runaway Tonight', 'Broken Amplifier', 'Feedback Loop']],
  [7, 'Paper Boats', 2026, '1500530855697-b586d89ba3ee', ['Harbor Lights', 'Paper Boats', 'Home Again', 'Linen & Rain']],
  [7, 'Field Notes', 2024, '1477346611705-65d1883cee1e', ['Wildflower Road', 'Pine & Ember', 'Little Cabin']],
];

export interface DemoAlbum {
  id: string;
  collectionId: number;
  title: string;
  artistId: string;
  artist: string;
  year: number;
  coverUrl: string;
}

// ---------------------------------------------------------------------------
// Original lyrics (written for this demo)
// ---------------------------------------------------------------------------
const LYRIC_SETS: string[][] = [
  [
    'City lights are blinking out of time',
    'I keep your number written on my mind',
    'Every street is humming our old song',
    'Funny how the night feels twice as long',
    '♪',
    'So turn it up, let the speakers glow',
    'We were never built for going slow',
    'Hold the moment, do not let it fade',
    'We are the afterglow we made',
    '♪',
    'Radio static, whispers in the dark',
    'Two lost signals finding the same spark',
    'If tomorrow never answers back',
    'I will still be dancing on this track',
    'So turn it up, let the speakers glow',
    'We are the afterglow',
  ],
  [
    'Woke up early with the window wide',
    'Morning coming slowly from the other side',
    'Coffee cooling, pages on the floor',
    'I do not need the noise like I did before',
    '♪',
    'And I will take the long way north',
    'Count the mile signs back and forth',
    'Every road that I have known',
    'Somehow brings me closer home',
    '♪',
    'Copper sunlight on an empty field',
    'All the little wounds the summers healed',
    'Write it down so I will not forget',
    'The best of us has not happened yet',
    'And I will take the long way north',
    'Back to where it all began',
  ],
  [
    'Soft blue evening, velvet on the moon',
    'You hum a melody, I know the tune',
    'Floating slowly in a paper sky',
    'Nothing here is asking us to try',
    '♪',
    'Let it bloom, let it bloom',
    'Like a garden in an empty room',
    'Every color that we lost',
    'Comes back softer than it cost',
    '♪',
    'Ocean in a jar upon the shelf',
    'Little pieces of a younger self',
    'If you hold it to the light',
    'You can see us shining bright',
    'Let it bloom, let it bloom',
    'Slow bloom',
  ],
  [
    'Honey in the air and smoke in the room',
    'Golden hour falling way too soon',
    'Call me later when the city sleeps',
    'I will tell you all the secrets that it keeps',
    '♪',
    'Slow dance, slow dance in the kitchen light',
    'Spin me round until it feels just right',
    'Sunday drive with the windows down',
    'Only us in this whole town',
    '♪',
    'Bass line rolling like a summer tide',
    'Keep your hand in mine, enjoy the ride',
    'Every minute melting into gold',
    'Some love stories never do get old',
    'Slow dance, slow dance in the kitchen light',
    'Stay with me tonight',
  ],
];

function buildSyncedLyrics(set: string[], durationMs: number): string {
  const startSec = 11;
  const step = Math.max(4.2, (durationMs / 1000 - startSec - 20) / (set.length * 1.6));
  const lines: string[] = [];
  let t = startSec;
  let i = 0;
  while (t < durationMs / 1000 - 12) {
    const text = set[i % set.length];
    if (text === '♪') {
      // Instrumental break: a pause between verses, no line on screen
      t += step * 1.5;
      i += 1;
      continue;
    }
    const m = Math.floor(t / 60);
    const s = (t % 60).toFixed(2).padStart(5, '0');
    lines.push(`[${String(m).padStart(2, '0')}:${s}] ${text}`);
    t += step;
    i += 1;
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Albums + tracks
// ---------------------------------------------------------------------------
const MOODS = ['Bright', 'Dreamy', 'Mellow', 'Energetic', 'Nocturnal', 'Warm'];

export const DEMO_ALBUMS: DemoAlbum[] = [];
export const DEMO_TRACKS: BackendRadioheadTrack[] = [];

ALBUM_TABLE.forEach(([artistIdx, title, year, cover, songs], albumIdx) => {
  const artist = DEMO_ARTISTS[artistIdx];
  const album: DemoAlbum = {
    id: `demo-album-${albumIdx + 1}`,
    collectionId: 900100 + albumIdx,
    title,
    artistId: artist.id,
    artist: artist.name,
    year,
    coverUrl: img(cover),
  };
  DEMO_ALBUMS.push(album);
  songs.forEach((song, songIdx) => {
    const n = DEMO_TRACKS.length;
    const durationMs = (158 + ((n * 37 + songIdx * 23) % 104)) * 1000;
    DEMO_TRACKS.push({
      id: `demo-track-${n + 1}`,
      title: song,
      artist: artist.name,
      album: title,
      category: artist.id,
      year,
      coverUrl: album.coverUrl,
      previewUrl: '',
      durationMs,
      bpm: 84 + ((n * 13) % 64),
      mood: `${MOODS[n % MOODS.length]} ${artist.genre}`,
      synced: true,
      syncedLyrics: buildSyncedLyrics(LYRIC_SETS[(artistIdx + songIdx) % LYRIC_SETS.length], durationMs),
    });
  });
});

const byId = (id: string) => DEMO_TRACKS.find((t) => t.id === id)!;
const pick = (...nums: number[]) => nums.map((n) => byId(`demo-track-${n}`));

export const demoArtistByName = (name: string) =>
  DEMO_ARTISTS.find((a) => a.name.toLowerCase() === name.trim().toLowerCase()) || null;

export const demoArtistById = (id: string) => DEMO_ARTISTS.find((a) => a.id === id) || null;

export const demoAlbumById = (id: string | number) =>
  DEMO_ALBUMS.find((a) => a.id === String(id) || a.collectionId === Number(id)) || null;

export function demoArtistTracks(nameOrId: string): BackendRadioheadTrack[] {
  const clean = decodeURIComponent(String(nameOrId).replace(/^online-artist-/, '')).trim().toLowerCase();
  const artist = DEMO_ARTISTS.find((a) => a.id === clean || a.name.toLowerCase() === clean);
  if (!artist) return [];
  return DEMO_TRACKS.filter((t) => t.artist === artist.name);
}

export function demoAlbumTracks(collectionId: number | string): BackendRadioheadTrack[] {
  const album = demoAlbumById(collectionId);
  return album ? DEMO_TRACKS.filter((t) => t.album === album.title && t.artist === album.artist) : [];
}

export function demoArtistAlbums(artistName: string): DemoAlbum[] {
  return DEMO_ALBUMS.filter((a) => a.artist.toLowerCase() === artistName.trim().toLowerCase());
}

export function demoSearchTracks(query: string, limit = 15): BackendRadioheadTrack[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return DEMO_TRACKS.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q) ||
      (t.mood || '').toLowerCase().includes(q)
  ).slice(0, limit);
}

export function demoArtistItem(a: DemoArtist): LiveAlbumItem {
  return {
    id: a.id,
    name: a.name,
    artist: a.name,
    albumTitle: 'Popular',
    imageUrl: a.portrait,
    type: 'artist',
    genre: a.genre,
    nb_fan: a.listeners,
  };
}

export function demoSearchArtists(query: string): LiveAlbumItem[] {
  const q = query.trim().toLowerCase();
  return DEMO_ARTISTS.filter((a) => !q || a.name.toLowerCase().includes(q) || a.genre.toLowerCase().includes(q)).map(
    demoArtistItem
  );
}

export function demoSearchAlbums(query: string): LiveAlbumItem[] {
  const q = query.trim().toLowerCase();
  return DEMO_ALBUMS.filter(
    (a) =>
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.artist.toLowerCase().includes(q) ||
      (demoArtistById(a.artistId)?.genre || '').toLowerCase().includes(q)
  ).map(
    (a) => ({
      id: a.id,
      name: a.title,
      artist: a.artist,
      albumTitle: a.title,
      year: a.year,
      imageUrl: a.coverUrl,
      collectionId: a.collectionId,
      trackCount: demoAlbumTracks(a.collectionId).length,
      type: 'album' as const,
    })
  );
}

export function demoPinnedItem(a: DemoArtist): PinnedServerItem {
  return {
    id: a.id,
    name: a.name,
    artist: a.name,
    albumTitle: 'Popular',
    imageUrl: a.portrait,
    type: 'artist',
    description: a.bio,
    categoryTag: a.genre,
  };
}

export function demoAlbumPinnedItem(a: DemoAlbum): PinnedServerItem {
  return {
    id: a.id,
    name: a.title,
    artist: a.artist,
    albumTitle: a.title,
    year: a.year,
    imageUrl: a.coverUrl,
    collectionId: a.collectionId,
    trackCount: demoAlbumTracks(a.collectionId).length,
    type: 'album',
    description: `${a.artist} · ${a.year}`,
    categoryTag: 'Album',
  };
}

const DEMO_GENRES: GenreItem[] = (
  [
    ['Synth-pop', '1618005182384-a83a8bd57fbe'],
    ['Indie Rock', '1506905925346-21bda4d32df4'],
    ['Dream Pop', '1579546929518-9e396f3cc809'],
    ['R&B', '1550859492-d5da9d8e45f3'],
    ['Synthwave', '1614850523459-c2f4c699c52e'],
    ['Lo-fi', '1470071459604-3b5ec3a7fe05'],
    ['Alt Rock', '1541701494587-cb58502866ab'],
    ['Acoustic', '1500530855697-b586d89ba3ee'],
  ] as const
).map(([name, photo], i) => ({ id: i + 1, name, imageUrl: img(photo, 400) }));

export function demoGenreChart(id: number): GenreChart {
  const genre = DEMO_GENRES.find((g) => g.id === id)?.name || '';
  const artists = DEMO_ARTISTS.filter((a) => a.genre === genre);
  return {
    tracks: DEMO_TRACKS.filter((t) => artists.some((a) => a.name === t.artist)),
    artists: artists.map(demoArtistItem),
  };
}

// ---------------------------------------------------------------------------
// Home, library, queue
// ---------------------------------------------------------------------------
export function demoHomeDiscovery(): LiveHomeDiscovery {
  return {
    year: 2026,
    topGlobal: pick(1, 21, 13, 5, 17, 25, 30, 9, 2, 34, 41, 22, 14, 37, 26),
    topIndonesia: pick(4, 18, 29, 10, 33, 6, 44, 38, 15, 21, 30, 12),
    topArtists: DEMO_ARTISTS.map(demoArtistItem),
    newAlbums: demoSearchAlbums(''),
    genres: DEMO_GENRES,
    fetchedAt: Date.now(),
  };
}

export const DEMO_NOW_PLAYING = byId('demo-track-1');
export const DEMO_PINNED = [0, 3, 2, 5, 1, 4].map((i) => demoPinnedItem(DEMO_ARTISTS[i]));
export const DEMO_LIKED = pick(1, 5, 13, 17, 21, 25, 30, 41, 44, 9);
export const DEMO_QUEUE = pick(18, 22, 33, 6);

export const DEMO_PLAYLISTS: UserPlaylist[] = [
  {
    id: 'demo-pl-night-drive',
    name: 'Night Drive',
    description: 'Neon, chrome and empty highways.',
    coverUrl: img('1614850523459-c2f4c699c52e'),
    tracks: pick(1, 25, 26, 2, 3, 27, 28, 4),
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
  },
  {
    id: 'demo-pl-focus',
    name: 'Deep Focus',
    description: 'Lo-fi loops for long study sessions.',
    tracks: pick(29, 30, 31, 32, 33, 34, 35),
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
  },
  {
    id: 'demo-pl-sunday',
    name: 'Sunday Morning',
    description: 'Slow coffee, soft guitars.',
    coverUrl: img('1550859492-d5da9d8e45f3'),
    tracks: pick(40, 41, 42, 43, 20, 21, 24),
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
  },
  {
    id: 'demo-pl-gym',
    name: 'Loud & Fast',
    description: 'Riffs and big drums.',
    tracks: pick(36, 37, 38, 39, 9, 10),
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
  },
];

// ---------------------------------------------------------------------------
// Live Sync: a fictional friend listening right now
// ---------------------------------------------------------------------------
export const DEMO_FRIENDS = [
  { id: 'demo-friend-maya', name: 'Maya Chen', username: 'mayachen', tag: 'Listening now', avatarUrl: img('1517841905240-472988babdf9', 200) },
  { id: 'demo-friend-leo', name: 'Leo Hart', username: 'leohart', tag: 'Online', avatarUrl: img('1599566150163-29194dcaad36', 200) },
  { id: 'demo-friend-zoe', name: 'Zoe Park', username: 'zoepark', tag: 'Away', avatarUrl: img('1438761681033-6461ffad8d80', 200) },
];

export const DEMO_FRIEND_TRACK = byId('demo-track-17');
