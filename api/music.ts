/**
 * /api/music: one cached backend for every piece of music data in the app.
 *
 *   ?action=library                          the bundled catalogue, without lyrics
 *   ?action=lyrics&artist=&title=&duration=  synced lyrics that fit the audio length
 *   ?action=home                             charts, new albums, artists, genres
 *   ?action=genre&id=                        chart of one genre
 *   ?action=similar&artist=&title=&genre=    songs that fit after this one
 *   ?action=search&type=tracks|artists|albums&q=
 *   ?action=artist&name=&id=                 popular songs of an artist (id = Deezer artist)
 *   ?action=artistid&name=&song=             Deezer id of the artist who sings a song
 *   ?action=discography&name=&id=            albums of an artist
 *   ?action=portrait&name=&id=               artist photo
 *   ?action=album&id=                        songs of an album
 *
 * Every answer is cached at three levels: this instance's memory, the CDN
 * (s-maxage + stale-while-revalidate) and the browser. Nothing here is made up:
 * a value the source does not give (e.g. a duration) is left empty.
 */
import fs from 'node:fs';
import path from 'node:path';
import { artistCredits, hasNamesake, mainArtist, parseTitle, sameArtist, sameSong, sameTitle, songKey, squash } from '../src/utils/songIdentity.js';
import { matchLevel, rankSongs } from '../src/utils/searchRank.js';

interface Track {
  /** 0 to 1, from Deezer. */
  popularity?: number;
  id: string;
  title: string;
  artist: string;
  album: string;
  category?: string;
  year: number;
  coverUrl: string;
  previewUrl: string;
  durationMs: number;
  mood?: string;
  dominantColors?: string[];
  spotifyUrl?: string;
  syncedLyrics?: string;
  plainLyrics?: string;
  instrumental?: boolean;
  /** Uploads that were checked against the official recording. */
  sources?: { yt?: string; sc?: string };
  /** Ids of entries that were the same recording; saved playlists may still use them. */
  otherIds?: string[];
}

class UpstreamError extends Error {}

const MIN = 60;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// ---------------------------------------------------------------------------
// Upstream fetch with an in-memory cache, request sharing and one retry
// ---------------------------------------------------------------------------
const memory = new Map<string, { at: number; data: any }>();
const pending = new Map<string, Promise<any>>();
const MAX_MEMORY = 400;

async function getJson(url: string, ttlSec: number): Promise<any> {
  const hit = memory.get(url);
  if (hit && Date.now() - hit.at < ttlSec * 1000) return hit.data;
  const running = pending.get(url);
  if (running) return running;

  const job = (async () => {
    let lastError = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 350));
      try {
        const res = await fetch(url, {
          headers: { Accept: 'application/json', 'User-Agent': 'Kasatune/1.0' },
          signal: AbortSignal.timeout(7000),
        });
        if (!res.ok) {
          lastError = `HTTP ${res.status}`;
          if (res.status === 404) break;
          continue;
        }
        const data = await res.json();
        // Deezer reports quota errors with HTTP 200
        if (data?.error) {
          lastError = String(data.error.message || data.error.type || 'upstream error');
          continue;
        }
        memory.set(url, { at: Date.now(), data });
        if (memory.size > MAX_MEMORY) memory.delete(memory.keys().next().value as string);
        return data;
      } catch (err: any) {
        lastError = err?.name || 'network error';
      }
    }
    if (hit) return hit.data; // an old answer beats no answer
    throw new UpstreamError(`${new URL(url).hostname}: ${lastError}`);
  })().finally(() => pending.delete(url));

  pending.set(url, job);
  return job;
}

const deezer = (p: string, ttl: number) => getJson(`https://api.deezer.com/${p}`, ttl);

/**
 * Deezer allows about 50 requests in 5 seconds. Similar songs need a dozen at once, so
 * they take turns (40 per 5 seconds) and leave room for Home, search and artist pages.
 */
const turns: number[] = [];
async function deezerInTurn(p: string, ttl: number): Promise<any> {
  const url = `https://api.deezer.com/${p}`;
  const isReady = () => pending.has(url) || Date.now() - (memory.get(url)?.at ?? 0) < ttl * 1000;
  for (let attempt = 0; ; attempt++) {
    if (!isReady()) {
      const now = Date.now();
      const at = turns.length < 40 ? now : Math.max(now, turns[turns.length - 40] + 5000);
      turns.push(at);
      if (turns.length > 60) turns.splice(0, turns.length - 60);
      if (at > now) await new Promise((r) => setTimeout(r, at - now));
    }
    try {
      return await getJson(url, ttl);
    } catch (err: any) {
      if (attempt >= 2 || !/quota/i.test(err?.message || '')) throw err;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
}
const itunes = (p: string, ttl: number) => getJson(`https://itunes.apple.com/${p}`, ttl);
const enc = encodeURIComponent;

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------
const looseTitle = (title: string) => parseTitle(title).main;

function streamUrl(artist: string, title: string, durationMs: number, sources: Track['sources'] = {}): string {
  const p = new URLSearchParams({ q: `${artist} ${title}`.trim(), artist, title });
  if (durationMs > 1000) p.set('duration', String(Math.round(durationMs / 1000)));
  if (sources.yt) p.set('yt', sources.yt);
  if (sources.sc) p.set('sc', sources.sc);
  return `/api/stream?${p.toString()}`;
}

const yearOf = (d: unknown) => parseInt(String(d || '').slice(0, 4), 10) || 0;
const appleArt = (u?: string) => (u ? u.replace(/\/\d+x\d+(?:bb)?\.(jpg|png|webp)$/i, '/600x600bb.$1') : '');

// ---------------------------------------------------------------------------
// Bundled catalogue
// ---------------------------------------------------------------------------
let library: Track[] | null = null;

function readData(name: string): Track[] {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src', 'data', name), 'utf8'));
}

function getLibrary(): Track[] {
  if (library) return library;
  const kept = new Map<string, Track>();
  const ids = new Set<string>();
  const list: Track[] = [];
  for (const raw of [...readData('music_library.json'), ...readData('friend_tracks.json')]) {
    const key = songKey(raw);
    if (ids.has(raw.id)) continue;
    ids.add(raw.id);
    const same = kept.get(key);
    if (same) {
      (same.otherIds ||= []).push(raw.id);
      continue;
    }
    const url = raw.previewUrl || '';
    // 30-second previews and search addresses: play the full song through the resolver
    const needsStream = !url || /^\/api\/stream|audio-ssl\.itunes\.apple\.com|cdnt-preview\.dzcdn\.net/.test(url);
    const track: Track = { ...raw, previewUrl: needsStream ? streamUrl(raw.artist, raw.title, raw.durationMs, raw.sources) : url };
    kept.set(key, track);
    list.push(track);
  }
  library = list;
  return list;
}

function libraryIndex() {
  return getLibrary().map((t) => ({
    id: t.id,
    ...(t.otherIds ? { otherIds: t.otherIds } : {}),
    title: t.title,
    artist: t.artist,
    album: t.album,
    category: t.category,
    year: t.year,
    coverUrl: t.coverUrl,
    previewUrl: t.previewUrl,
    durationMs: t.durationMs,
    mood: t.mood,
    dominantColors: t.dominantColors,
    spotifyUrl: t.spotifyUrl || undefined,
    synced: Boolean(t.syncedLyrics && t.syncedLyrics.length > 20),
  }));
}

function findInLibrary(artist: string, title: string, id?: string): Track | null {
  const lib = getLibrary();
  if (id) {
    const byId = lib.find((t) => t.id === id);
    if (byId) return byId;
  }
  return lib.find((t) => sameSong(t, { artist, title })) || null;
}

// ---------------------------------------------------------------------------
// Lyrics: the timing only fits a recording of the same length, so the audio's
// real duration decides which LRCLIB entry is used.
// ---------------------------------------------------------------------------
interface LrcEntry {
  id: number;
  trackName: string;
  artistName: string;
  duration: number;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}
type LyricMatch = 'exact' | 'approx' | 'plain' | 'none';

const ASIAN = /[\uac00-\ud7af\u3040-\u30ff\u4e00-\u9faf]/;

function parseLines(lrc: string) {
  const out: Array<{ t: number; tag: string; x: string }> = [];
  for (const line of (lrc || '').split('\n')) {
    const m = line.match(/^\s*(\[(\d+):(\d+(?:\.\d+)?)\])\s*(.*)$/);
    if (m) out.push({ t: Number(m[2]) * 60 + Number(m[3]), tag: m[1], x: m[4].trim() });
  }
  return out;
}

/** Keep our romanised lines when the timing comes from another source. */
function withRomanLines(lrc: string, stored: string): string {
  const st = parseLines(stored);
  const roman = new Map<string, string>();
  for (let i = 0; i + 1 < st.length; i++) {
    if (st[i].t === st[i + 1].t && ASIAN.test(st[i].x) && !ASIAN.test(st[i + 1].x)) roman.set(squash(st[i].x), st[i + 1].x);
  }
  if (roman.size === 0) return lrc;
  return parseLines(lrc)
    .flatMap((l) => {
      const r = roman.get(squash(l.x));
      return r ? [`${l.tag} ${l.x}`, `${l.tag} ${r}`] : [`${l.tag} ${l.x}`];
    })
    .join('\n');
}

function pickLyrics(entries: LrcEntry[], artist: string, title: string, sec: number) {
  const fits = entries.filter((e) => sameArtist(e.artistName, artist) && sameTitle(e.trackName, title));
  const synced = fits
    .filter((e) => !e.instrumental && e.syncedLyrics)
    .map((e) => ({ e, diff: sec > 0 ? Math.abs(e.duration - sec) : 0, lines: parseLines(e.syncedLyrics as string).filter((l) => l.x) }))
    .filter((c) => c.lines.length > 2 && (sec <= 0 || c.lines[c.lines.length - 1].t <= sec + 1));

  // Several uploads often exist for one recording: prefer the timing most of them agree on
  const agrees = (a: (typeof synced)[number], b: (typeof synced)[number]) => {
    const at = new Map(b.lines.map((l) => [squash(l.x), l.t]));
    const d = a.lines
      .slice(0, 14)
      .map((l) => (at.has(squash(l.x)) ? Math.abs((at.get(squash(l.x)) as number) - l.t) : -1))
      .filter((v) => v >= 0)
      .sort((x, y) => x - y);
    return d.length > 2 && d[d.length >> 1] < 0.4;
  };
  const best = (pool: typeof synced) => {
    const native = pool.some((c) => ASIAN.test(c.e.syncedLyrics as string));
    const score = (c: (typeof synced)[number]) =>
      pool.filter((o) => o !== c && agrees(c, o)).length * 2 - c.diff + (native && ASIAN.test(c.e.syncedLyrics as string) ? 8 : 0) + Math.min(3, c.lines.length / 20);
    return pool.map((c) => ({ c, s: score(c) })).sort((a, b) => b.s - a.s)[0]?.c || null;
  };

  const exact = best(synced.filter((c) => c.diff <= 3));
  const near = exact ? null : synced.filter((c) => c.diff <= 15).sort((a, b) => a.diff - b.diff)[0] || null;
  return {
    exact,
    near,
    plain: fits.find((e) => !e.instrumental && e.plainLyrics)?.plainLyrics || synced[0]?.e.plainLyrics || null,
    instrumental: fits.length > 0 && fits.every((e) => e.instrumental),
  };
}

async function getLyrics(artist: string, title: string, durationSec: number, id: string) {
  const lib = findInLibrary(artist, title, id);
  const answer = (synced: string | null, plain: string | null, match: LyricMatch, source: string | null, instrumental = false) => ({
    syncedLyrics: synced,
    plainLyrics: plain,
    instrumental,
    match,
    source,
  });
  if (lib?.instrumental) return answer(null, null, 'none', 'library', true);

  const libSec = lib ? lib.durationMs / 1000 : 0;
  const sec = durationSec > 0 ? durationSec : libSec;
  const libSynced = lib?.syncedLyrics && lib.syncedLyrics.length > 20 ? lib.syncedLyrics : null;
  const libDiff = Math.abs(libSec - sec);
  if (libSynced && libDiff <= 2.5) return answer(libSynced, null, 'exact', 'library');

  const t = parseTitle(title).text;
  const a = mainArtist(artist);
  const urls = [
    `https://lrclib.net/api/search?track_name=${enc(t)}&artist_name=${enc(a)}`,
    `https://lrclib.net/api/search?q=${enc(`${t} ${a}`)}`,
  ];
  const settled = await Promise.allSettled(urls.map((u) => getJson(u, DAY)));
  const lists = settled.flatMap((s) => (s.status === 'fulfilled' && Array.isArray(s.value) ? [s.value as LrcEntry[]] : []));
  if (lists.length === 0) {
    if (libSynced) return answer(libSynced, null, 'approx', 'library');
    if (lib?.plainLyrics) return answer(null, lib.plainLyrics, 'plain', 'library');
    throw new UpstreamError('lrclib.net unreachable');
  }
  const unique = [...new Map(lists.flat().map((e) => [e.id, e])).values()];
  const found = pickLyrics(unique, artist, title, sec);
  if (found.exact) {
    return answer(withRomanLines(found.exact.e.syncedLyrics as string, libSynced || ''), null, 'exact', 'lrclib');
  }
  if (libSynced && (!found.near || libDiff <= found.near.diff)) return answer(libSynced, null, 'approx', 'library');
  if (found.near) return answer(found.near.e.syncedLyrics, null, 'approx', 'lrclib');
  const plain = lib?.plainLyrics || found.plain;
  if (plain) return answer(null, plain, 'plain', lib?.plainLyrics ? 'library' : 'lrclib');
  return answer(null, null, 'none', null, found.instrumental);
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------
function fromApple(item: any, category = 'online'): Track {
  const artist = item.artistName || '';
  const durationMs = Number(item.trackTimeMillis) || 0;
  return {
    id: `online-trk-${item.trackId}`,
    title: item.trackName,
    artist,
    album: item.collectionName || item.trackName,
    category,
    year: yearOf(item.releaseDate),
    coverUrl: appleArt(item.artworkUrl100),
    previewUrl: streamUrl(artist, item.trackName, durationMs),
    durationMs,
    mood: item.primaryGenreName || undefined,
    spotifyUrl: item.trackViewUrl,
  };
}

function fromDeezer(item: any, category = 'online', album?: any): Track {
  const artist = String(item.artist?.name || album?.artist?.name || '');
  const title = String(item.title || '');
  const durationMs = (Number(item.duration) || 0) * 1000;
  const alb = item.album || album || {};
  return {
    id: `chart-dz-${item.id}`,
    title,
    artist,
    album: alb.title || title,
    category,
    year: yearOf(item.release_date || alb.release_date),
    coverUrl: alb.cover_xl || alb.cover_big || alb.cover_medium || '',
    previewUrl: streamUrl(artist, title, durationMs),
    durationMs,
    ...(item.rank ? { popularity: Math.min(1, Math.round(item.rank / 1e4) / 100) } : {}),
  };
}

const NOT_ORIGINAL =
  /\b(karaoke|instrumental|sped up|speed up|slowed|reverb|nightcore|cover|tribute|fan ?made|parody|lo-?fi|backing track|minus one|off vocal|commentary|interview|music box|lullaby|piano version|8-bit|8d audio)\b/i;

/** `fold` also merges other versions (live, remix) into the first one. */
function dedupe<T extends { artist: string; title: string }>(list: T[], fold = true): T[] {
  const seen = new Set<string>();
  return list.filter((t) => {
    const k = fold ? `${squash(mainArtist(t.artist))}|${looseTitle(t.title)}` : songKey(t);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const ok = <T,>(r: PromiseSettledResult<T>, fallback: T): T => (r.status === 'fulfilled' ? r.value : fallback);

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------
async function indonesiaChart(): Promise<Track[]> {
  const feed = await getJson('https://rss.marketingtools.apple.com/api/v2/id/music/most-played/25/songs.json', HOUR);
  const rows: any[] = feed?.feed?.results || [];
  // The chart has no song lengths, so read them from the catalogue in one lookup
  const details = await itunes(`lookup?id=${rows.map((r) => r.id).join(',')}&country=id&entity=song`, DAY).catch(() => null);
  const byId = new Map<string, any>((details?.results || []).map((d: any) => [String(d.trackId), d]));
  return rows.map((r) => {
    const d = byId.get(String(r.id));
    if (d?.trackName) return { ...fromApple(d), id: `chart-am-id-${r.id}` };
    return {
      id: `chart-am-id-${r.id}`,
      title: r.name,
      artist: r.artistName,
      album: r.name,
      category: 'online',
      year: yearOf(r.releaseDate),
      coverUrl: appleArt(r.artworkUrl100),
      previewUrl: streamUrl(r.artistName, r.name, 0),
      durationMs: 0,
      mood: r.genres?.[0]?.name,
    };
  });
}

/** Newest albums that are on the Indonesia and US album charts right now. */
async function newAlbums() {
  const feeds = await Promise.allSettled(
    ['id', 'us'].map((c) => getJson(`https://rss.marketingtools.apple.com/api/v2/${c}/music/most-played/50/albums.json`, 3 * HOUR))
  );
  const rows = feeds.flatMap((f) => (f.status === 'fulfilled' ? f.value?.feed?.results || [] : []));
  if (rows.length === 0) throw new UpstreamError('album charts unreachable');
  const today = new Date().toISOString().slice(0, 10);
  const seen = new Set<string>();
  return rows
    .filter((r: any) => r.releaseDate && r.releaseDate <= today && !seen.has(r.id) && seen.add(r.id))
    .sort((a: any, b: any) => String(b.releaseDate).localeCompare(String(a.releaseDate)))
    .slice(0, 14)
    .map((r: any) => ({
      id: `online-album-${r.id}`,
      name: r.name,
      artist: r.artistName,
      albumTitle: r.name,
      year: yearOf(r.releaseDate),
      releaseDate: r.releaseDate,
      imageUrl: appleArt(r.artworkUrl100),
      collectionId: Number(r.id),
      type: 'album',
      genre: r.genres?.[0]?.name,
    }));
}

async function getGenres() {
  const data = await deezer('genre', DAY);
  return (data.data || [])
    .filter((g: any) => g.id !== 0 && g.name)
    .map((g: any) => ({ id: g.id, name: g.name, imageUrl: g.picture_xl || g.picture_big || g.picture_medium }));
}

const mapArtist = (a: any) => ({
  id: `online-artist-dz-${a.id}`,
  name: a.name,
  artist: a.name,
  albumTitle: '',
  imageUrl: a.picture_xl || a.picture_big || '',
  type: 'artist',
  ...(a.nb_fan ? { nb_fan: a.nb_fan } : {}),
});

async function getHome() {
  const [globalR, idR, artistsR, albumsR, genresR] = await Promise.allSettled([
    deezer('chart/0/tracks?limit=50', HOUR).then((d) => dedupe((d.data || []).map((t: any) => fromDeezer(t)) as Track[]).slice(0, 25)),
    indonesiaChart().then((l) => dedupe(l)),
    deezer('chart/0/artists?limit=20', HOUR).then((d) => (d.data || []).map(mapArtist)),
    newAlbums(),
    getGenres(),
  ]);
  const topGlobal = ok(globalR, [] as Track[]);
  const topIndonesia = ok(idR, [] as Track[]);
  if (topGlobal.length === 0 && topIndonesia.length === 0) throw new UpstreamError('charts unreachable');
  return {
    year: new Date().getFullYear(),
    topGlobal,
    topIndonesia,
    topArtists: ok(artistsR, [] as any[]),
    newAlbums: ok(albumsR, [] as any[]),
    genres: ok(genresR, [] as any[]),
    fetchedAt: Date.now(),
    partial: [globalR, idR, artistsR, albumsR, genresR].some((r) => r.status === 'rejected'),
  };
}

async function getGenre(id: string) {
  const [tracks, artists] = await Promise.all([
    deezer(`chart/${id}/tracks?limit=50`, HOUR),
    deezer(`chart/${id}/artists?limit=12`, HOUR).catch(() => ({ data: [] })),
  ]);
  return {
    tracks: dedupe((tracks.data || []).map((t: any) => fromDeezer(t)) as Track[]).slice(0, 30),
    artists: (artists.data || []).map(mapArtist),
  };
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------
/** Deezer ids of catalogue artists, so another artist with the same name never takes their page. */
const CATALOGUE_ARTISTS: Record<string, number> = {
  eve: 69128312,
  drake: 246791,
  twice: 161553,
  aespa: 113547672,
  lesserafim: 168158797,
  hearts2hearts: 303043121,
  jkt48: 6894035,
  radiohead: 399,
  brunomars: 429675,
  playboicarti: 10002824,
  sheilaon7: 173714,
  richbrian: 13874291,
  tsukuyomi: 1433188,
  yorushika: 67898492,
  yoasobi: 108153772,
  kanaria: 15059527,
  roselia: 6749617,
  liella: 161139202,
  oxt: 13924431,
  aihiguchi: 74613812,
  niki: 506832,
};

const ALIASES: Array<[RegExp, string, number?]> = [
  [/^eve$/i, 'Eve', 1080967231],
  [/^(tsukoyomi|tsukuyomi|月詠み)$/i, 'Tsukuyomi', 1535362772],
  [/^hindia$/i, 'Hindia', 1440146558],
  [/^nirvana$/i, 'Nirvana', 112018],
  [/^sheila ?on ?7$/i, 'Sheila On 7', 299830776],
  [/^rich ?brian$/i, 'Rich Brian', 1023207266],
  [/^radiohead$/i, 'Radiohead', 657515],
];
const aliasOf = (q: string) => ALIASES.find(([rx]) => rx.test(q.trim()));

/** Songs of an Apple artist or album: the Indonesian catalogue first, then the US one. */
async function appleLookup(id: number | string, limit: number, ttl: number): Promise<any[]> {
  for (const country of ['id', 'us']) {
    const rows: any[] = (await itunes(`lookup?id=${id}&entity=song&limit=${limit}&country=${country}`, ttl)).results || [];
    if (rows.some((r) => r.trackName)) return rows;
  }
  return [];
}

async function searchTracks(q: string, limit: number): Promise<{ items: Track[]; partial: boolean }> {
  const local = getLibrary()
    .filter((t) => matchLevel(q, t) >= 1)
    .map(({ syncedLyrics: _s, plainLyrics: _p, sources: _src, ...t }) => t as Track);

  const wantsCover = NOT_ORIGINAL.test(q);
  const usable = (t: Track) => Boolean(t.title && t.artist) && (wantsCover || !NOT_ORIGINAL.test(`${t.title} ${t.album} ${t.artist}`));
  const apple = (country: string) =>
    itunes(`search?term=${enc(q)}&entity=song&limit=50&country=${country}`, 6 * HOUR).then((d) =>
      ((d.results || []) as any[]).filter((i) => i.trackName).map((i) => fromApple(i)).filter(usable)
    );
  // Some songs are only on one of the two services
  const jobs = [
    apple('id'),
    deezer(`search?q=${enc(q)}&limit=50`, 6 * HOUR).then((d) => ((d.data || []) as any[]).map((t) => fromDeezer(t)).filter(usable)),
  ];
  // When one has answered, a slow one gets two more seconds
  const late = Promise.any(jobs).then(() => new Promise<never>((_, no) => setTimeout(() => no(new UpstreamError('slow')), 2000)));
  const [indonesia, dz] = await Promise.allSettled(jobs.map((job) => Promise.race([job, late])));
  const partial = indonesia.status === 'rejected' || dz.status === 'rejected';
  const sources: Array<{ songs: Track[]; bonus?: number; lead?: number }> = [
    { songs: local, bonus: 0.3 },
    { songs: ok(indonesia, [] as Track[]), lead: 0.3 },
    { songs: ok(dz, [] as Track[]) },
  ];
  // Songs that are not sold in Indonesia
  const isClear = sources.some((s) => s.songs.some((t) => matchLevel(q, t) >= 2));
  const abroad = isClear ? null : await apple('us').catch(() => null);
  if (abroad) sources.push({ songs: abroad, lead: 0.3 });
  if (indonesia.status === 'rejected' && dz.status === 'rejected' && !abroad && local.length === 0) throw indonesia.reason;
  return { items: rankSongs(q, sources, limit), partial };
}

async function searchArtists(q: string) {
  const alias = aliasOf(q);
  const term = alias ? alias[1] : q;
  const local = /v[ae]nder/i.test(q)
    ? [{ id: 'vander', name: 'vander! / vender!', artist: 'vander! (vandereism)', albumTitle: 'KING MOKONDO & Bencana Alam', imageUrl: '/covers/vander.jpg', type: 'artist', genre: 'Hip-Hop / Rap' }]
    : [];
  const data = await deezer(`search/artist?q=${enc(term)}&limit=10`, DAY).catch((err) => {
    if (local.length > 0) return { data: [] };
    throw err;
  });
  const seen = new Set<string>();
  const list = await Promise.all(
    (data.data || [])
      .filter((a: any) => a?.name && !seen.has(squash(a.name)) && seen.add(squash(a.name)))
      .map(async (a: any) => {
        const item = mapArtist(a);
        // Artists without a photo get the cover of their biggest song
        if (!item.imageUrl || /\/artist\/\//.test(item.imageUrl)) {
          const top = await deezer(`artist/${a.id}/top?limit=1`, DAY).catch(() => null);
          item.imageUrl = top?.data?.[0]?.album?.cover_big || '';
        }
        return item;
      })
  );
  return [...local, ...list];
}

async function searchAlbums(q: string, limit: number) {
  const fromItunes = await itunes(`search?term=${enc(q)}&entity=album&limit=50&country=id`, 6 * HOUR)
    .then((d) =>
      (d.results || [])
        .filter((i: any) => i.collectionName && i.collectionId)
        .map((i: any) => ({
          id: `online-album-${i.collectionId}`,
          name: i.collectionName,
          artist: i.artistName || '',
          albumTitle: i.collectionName,
          year: yearOf(i.releaseDate) || undefined,
          imageUrl: appleArt(i.artworkUrl100),
          trackCount: i.trackCount,
          collectionId: i.collectionId,
          type: 'album',
          genre: i.primaryGenreName,
        }))
    )
    .catch(() => []);
  if (fromItunes.length > 0) {
    const level = (a: any) => matchLevel(q, { title: a.name, artist: a.artist });
    return fromItunes.map((a: any) => ({ a, l: level(a) })).sort((x: any, y: any) => y.l - x.l).slice(0, limit).map((x: any) => x.a);
  }
  const d = await deezer(`search/album?q=${enc(q)}&limit=${limit}`, 6 * HOUR);
  return (d.data || []).map((a: any) => ({
    id: `online-album-dz${a.id}`,
    name: a.title,
    artist: a.artist?.name || '',
    albumTitle: a.title,
    imageUrl: a.cover_xl || a.cover_big || '',
    trackCount: a.nb_tracks,
    collectionId: `dz${a.id}`,
    type: 'album',
  }));
}

// ---------------------------------------------------------------------------
// Artist and album pages
// ---------------------------------------------------------------------------
function studioScore(i: any): number {
  const t = `${i.trackName || ''} ${i.collectionName || ''}`.toLowerCase();
  let s = 0;
  if (/live|unplugged|concert|bbc /.test(t)) s -= 50;
  if (/acoustic|remix|demo|radio edit|mix\)/.test(t)) s -= 30;
  if (i.trackTimeMillis && i.trackTimeMillis < 75000) s -= 40;
  return s;
}

const cleanAppleSongs = (rows: any[]) =>
  dedupe(
    rows
      .filter((i) => i.wrapperType === 'track' && i.trackName && !NOT_ORIGINAL.test(`${i.trackName} ${i.collectionName || ''}`))
      .sort((a, b) => studioScore(b) - studioScore(a))
      .map((i) => fromApple(i))
  );

/** The Deezer artist with exactly this name (the most followed one when several share it). */
async function deezerArtist(name: string, id = '', ask = deezer): Promise<{ id: number; name: string } | null> {
  if (id) return ask(`artist/${id}`, 7 * DAY).catch(() => null);
  const rows: any[] = (await ask(`search/artist?q=${enc(name)}&limit=10`, DAY)).data || [];
  return rows.filter((a) => squash(a.name) === squash(name)).sort((a, b) => (b.nb_fan || 0) - (a.nb_fan || 0))[0] || null;
}

// ---------------------------------------------------------------------------
// Similar songs: what plays after a song that was not started from a list
// ---------------------------------------------------------------------------
/**
 * Scenes Deezer knows no "related artists" for, with Apple Music ids
 * (0 = only in our own catalogue). Deezer hides songs that are not sold where the server
 * runs, and Vercel runs in the US; Apple answers for the country that is asked.
 * `words` recognises other artists by their song titles.
 */
const SCENES: Array<{ artists: Record<string, number>; genre?: RegExp; words: RegExp }> = [
  {
    artists: { 'Rita Tila': 734368291, Darso: 674987969, 'Detty Kurnia': 1084773468, 'Doel Sumbang': 540117061, 'Nining Meida': 1166498258, 'Yayan Jatnika': 1363587497, 'Abiel Jatnika': 1744846113 },
    words: /\b(sunda|kabogoh|duriat|bogoh|nyaah|teuing|hilap\w*|sesah|asih|urang|mawar bodas|cinulang|kapalang|kumaha|anjeun|geulis)\b/i,
  },
  {
    artists: { 'vander!': 0, 'Riski Inrahim': 0, NozoK: 1827918434, 'Tuan Tigabelas': 1276539512, BASBOI: 1189236812, Ramengvrl: 1188336506, 'Iwa K': 284032333, Saykoji: 489728682, 'Young Lex': 446845648, 'Ecko Show': 1103070117, 'Jogja Hip Hop Foundation': 943485199 },
    genre: /hip.?hop|rap|drill|trap/i,
    words: /\b(yang|aku|kamu|kau|gue|gua|lu|lagu|cinta|hati|tak|tidak|bukan|dan|di|ini|itu|akhir|zaman|semua\w*|buka|sumpah|malam|anak|orang|jalan|hidup|mati)\b/i,
  },
  {
    artists: { Hindia: 1440146558, Bernadya: 1644649172, 'Juicy Luicy': 939713271, Tulus: 1001681665, 'Sal Priadi': 1323414491, 'Nadin Amizah': 1231077996, Pamungkas: 1088228936, 'Sheila On 7': 299830776, 'Dewa 19': 118204259, 'Fabio Asher': 1605932377 },
    words: /\b(yang|aku|kamu|kau|cinta|hati|tak|tidak|bukan|dan|di|ini|itu|rindu|kasih|untuk|dengan|selalu|malam|sayang|jangan)\b/i,
  },
];
/** Deezer charts for the genre names Apple uses. */
const GENRE_CHARTS: Array<[RegExp, number]> = [
  [/hip.?hop|rap|trap|drill/i, 116],
  [/r&b|soul/i, 165],
  [/k-?pop|j-?pop|anime|asian/i, 16],
  [/alternative|indie/i, 85],
  [/rock|metal|punk/i, 152],
  [/electronic|techno|house/i, 106],
  [/dance/i, 113],
];

async function getSimilar(artist: string, title: string, genre: string) {
  const name = mainArtist(artist);
  const byName = getLibrary().filter((t) => sameArtist(mainArtist(t.artist), name));
  const isOurs = byName.some((t) => sameSong(t, { artist, title }));
  const mine = isOurs || !hasNamesake(name) ? byName : [];
  const findBySong = async () => {
    const rows: any[] = (await deezerInTurn(`search?q=${enc(`${name} ${parseTitle(title).text}`)}&limit=15`, 7 * DAY)).data || [];
    return rows.find((r) => sameSong({ artist: String(r.artist?.name || ''), title: String(r.title || '') }, { artist: name, title }))?.artist || null;
  };
  // The song tells artists with the same name apart
  const ownId = isOurs || !hasNamesake(name) ? CATALOGUE_ARTISTS[artistCredits(name)[0]] : undefined;
  let failed = false;
  const seed: { id: number; name: string } | null = ownId
    ? { id: ownId, name }
    : (await findBySong().catch(() => ((failed = true), null))) || (hasNamesake(name) ? null : await deezerArtist(name, '', deezerInTurn).catch(() => ((failed = true), null)));

  const related: any[] = seed
    ? (await deezerInTurn(`artist/${seed.id}/related?limit=12`, 7 * DAY).catch(() => ((failed = true), { data: [] }))).data || []
    : [];
  const top = (id: number, limit: number) =>
    deezerInTurn(`artist/${id}/top?limit=${limit}`, DAY)
      .then((d) => (d.data || []) as any[])
      .catch(() => ((failed = true), [] as any[]));

  const own = seed ? await top(seed.id, 12) : [];
  let artists: Array<{ id: number; name: string }> = related.map((a) => ({ id: a.id, name: a.name }));
  let chart = 0;
  let sceneSongs: Track[] = [];
  if (artists.length < 3) {
    if (!genre) {
      const rows = (await itunes(`search?term=${enc(`${name} ${parseTitle(title).text}`)}&entity=song&country=id&limit=5`, 7 * DAY).catch(() => null))?.results || [];
      genre = rows.find((r: any) => sameArtist(r.artistName, name))?.primaryGenreName || '';
    }
    const titles = [title, ...own.map((t) => String(t.title))].join(' / ');
    const scene =
      SCENES.find((s) => Object.keys(s.artists).some((a) => sameArtist(a, name))) ||
      SCENES.find((s) => (!s.genre || s.genre.test(genre)) && s.words.test(titles));
    if (scene) {
      artists = [...artists, ...Object.keys(scene.artists).map((a) => ({ id: 0, name: a }))];
      const ids = Object.values(scene.artists).filter(Boolean).join(',');
      sceneSongs = await itunes(`lookup?id=${ids}&entity=song&limit=9&country=id`, DAY)
        // Their own songs, not the pop songs they are a guest on
        .then((d) => cleanAppleSongs(d.results || []).filter((t) => Object.keys(scene.artists).some((a) => sameArtist(t.artist.split(/\s*[,&]\s*/)[0], a))))
        .catch(() => ((failed = true), []));
    } else chart = GENRE_CHARTS.find(([rx]) => rx.test(genre))?.[1] || 132;
  }

  const lists = await Promise.all([
    ...artists.slice(0, 12).map(async (a) => {
      return a.id ? (await top(a.id, 6)).filter((t) => sameArtist(t.artist?.name, a.name)) : [];
    }),
    chart ? deezerInTurn(`chart/${chart}/tracks?limit=40`, HOUR).then((d) => d.data || []).catch(() => ((failed = true), [])) : [],
  ]);

  // Songs of ours by these artists are included with our own, checked audio
  const ours = getLibrary().filter((t) => artists.some((a) => sameArtist(mainArtist(t.artist), a.name)));
  const light = ({ syncedLyrics: _s, plainLyrics: _p, sources: _src, ...t }: any) => t as Track;
  const library = getLibrary();
  const pool = [...[...own, ...lists.flat()].map((t) => fromDeezer(t)), ...sceneSongs, ...mine, ...ours]
    .filter((t) => t.title && t.artist && !NOT_ORIGINAL.test(`${t.title} ${t.album}`) && !/originally performed|tv size/i.test(`${t.title} ${t.album}`))
    .map((t) => light(library.find((m) => sameSong(m, t)) || t));
  // A few songs per artist, so nobody fills the station
  const count = new Map<string, number>();
  const tracks = dedupe(pool).filter((t) => {
    // Not the same song again, nor another version of it
    if (sameArtist(mainArtist(t.artist), name) && parseTitle(t.title).names.some((n) => parseTitle(title).names.includes(n))) return false;
    const who = squash(mainArtist(t.artist));
    const n = (count.get(who) || 0) + 1;
    count.set(who, n);
    return n <= (sameArtist(who, name) ? 10 : 7);
  });
  // A short answer would be remembered for a day; the app has its own fallback until the next try
  if (failed && tracks.length < 20) throw new UpstreamError('similar songs unreachable');
  return { tracks, partial: failed };
}

async function getArtist(name: string, deezerId = '') {
  // The Deezer id of the catalogue artist with this name, if there is one
  const own = CATALOGUE_ARTISTS[artistCredits(name)[0]];
  const namesake = Boolean(deezerId && own && String(own) !== deezerId);
  const alias = namesake ? undefined : aliasOf(name);
  if (!deezerId && own) deezerId = String(own);
  let term = alias ? alias[1] : name;
  let failed = false;
  let known = await deezerArtist(term, deezerId).catch(() => {
    failed = true;
    return null;
  });
  if (deezerId && known && !alias) term = known.name;
  // "Drake, Wizkid, Kyla" is a credit line: open its main artist. "Tyler, The Creator" is a name.
  if (!known && !failed && mainArtist(term) !== term) {
    term = mainArtist(term);
    known = await deezerArtist(term).catch(() => null);
  }

  const local = (namesake ? [] : getLibrary())
    .filter((t) => sameArtist(t.artist, term))
    .map(({ syncedLyrics: _s, plainLyrics: _p, sources: _src, ...t }) => t as Track);

  let online: Track[] = [];
  // Artists that only exist in our own catalogue need no lookup
  const localOnly = local.length > 0 && sameArtist(term, 'vander!, Riski Inrahim');
  if (!localOnly) {
    const top: Track[] = known
      ? await deezer(`artist/${known.id}/top?limit=50`, DAY)
          .then((d) => (d.data || []).map((t: any) => fromDeezer(t)) as Track[])
          .catch(() => [])
      : [];
    try {
      let ids: number[] = alias?.[2] ? [alias[2]] : [];
      if (ids.length === 0) {
        const found = await itunes(`search?term=${enc(term)}&entity=musicArtist&limit=10&country=id`, DAY);
        ids = (found.results || []).filter((a: any) => a.artistId && squash(a.artistName) === squash(term)).slice(0, 3).map((a: any) => a.artistId);
      }
      const lists = await Promise.all(ids.map((i) => appleLookup(i, 100, DAY).then(cleanAppleSongs)));
      // Several artists can share one name: take the one that has the songs we know
      const reference = [...top, ...local];
      const ranked = lists
        .map((list) => ({ list, shared: list.filter((t) => reference.some((r) => sameTitle(r.title, t.title))).length }))
        .sort((a, b) => b.shared - a.shared || b.list.length - a.list.length);
      if (ranked[0] && (alias || reference.length === 0 || ranked[0].shared > 0)) online = ranked[0].list;
      failed = false;
    } catch {
      failed = top.length === 0;
    }
    if (online.length === 0) online = dedupe(top.filter((t) => !NOT_ORIGINAL.test(`${t.title} ${t.album}`)));
  }
  if (failed && local.length === 0) throw new UpstreamError('artist catalogue unreachable');

  // Popular order, but play our own copy of the same recording when we have one
  const rest = [...local];
  const merged = online.map((t) => {
    const i = rest.findIndex((mine) => sameSong(mine, t));
    return i < 0 ? t : rest.splice(i, 1)[0];
  });
  // The artist's own songs first, then songs by others they appear on
  const isOwn = (t: Track) => sameArtist(mainArtist(t.artist), term) || sameArtist(t.artist.split(/\s*(?:,|&)\s*/)[0], term) || squash(t.artist) === squash(term);
  const all = [...merged, ...rest];
  return { tracks: [...all.filter(isOwn), ...all.filter((t) => !isOwn(t))].slice(0, 120) };
}

/** The albums of exactly this artist (not of everybody with a similar name). */
async function getDiscography(name: string, deezerId: string) {
  const id = deezerId || CATALOGUE_ARTISTS[artistCredits(name)[0]];
  const artist = (await deezerArtist(name, id ? String(id) : '')) || (await deezerArtist(mainArtist(name)));
  if (!artist) return [];
  const rows: any[] = (await deezer(`artist/${artist.id}/albums?limit=100`, DAY)).data || [];
  const seen = new Set<string>();
  return rows
    .filter((a) => a.title && !seen.has(squash(a.title)) && seen.add(squash(a.title)))
    .sort((a, b) => String(b.release_date || '').localeCompare(String(a.release_date || '')))
    .slice(0, 12)
    .map((a) => ({
      id: `online-album-dz${a.id}`,
      name: a.title,
      artist: artist.name,
      albumTitle: a.title,
      year: yearOf(a.release_date) || undefined,
      imageUrl: a.cover_xl || a.cover_big || '',
      collectionId: `dz${a.id}`,
      type: 'album',
    }));
}

async function getPortrait(name: string, deezerId = '') {
  const id = deezerId || CATALOGUE_ARTISTS[artistCredits(name)[0]];
  if (id) {
    const a: any = await deezer(`artist/${id}`, 7 * DAY).catch(() => null);
    if (a?.picture_xl && !/\/artist\/\//.test(a.picture_xl)) return { imageUrl: a.picture_xl };
  }
  for (const q of [...new Set([name, mainArtist(name)])]) {
    const list: any[] = (await deezer(`search/artist?q=${enc(q)}&limit=5`, 7 * DAY)).data || [];
    const usable = list.filter((a) => a.name && a.picture_xl && !/\/artist\/\//.test(a.picture_xl));
    const hit = usable.find((a) => squash(a.name) === squash(q)) || usable.find((a) => sameArtist(a.name, q));
    if (hit) return { imageUrl: hit.picture_xl };
  }
  return { imageUrl: null };
}

async function getAlbum(id: string) {
  if (/^dz\d+$/.test(id)) {
    const a = await deezer(`album/${id.slice(2)}`, 7 * DAY);
    return { tracks: (a.tracks?.data || []).map((t: any) => ({ ...fromDeezer({ ...t, album: a }, `online-album-${id}`), year: yearOf(a.release_date) })) };
  }
  return { tracks: (await appleLookup(id, 200, 7 * DAY)).filter((i: any) => i.wrapperType === 'track' && i.trackName).map((i: any) => fromApple(i, `online-album-${id}`)) };
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------
function send(res: any, status: number, body: unknown, cache: string) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  res.end(JSON.stringify(body));
}
const cached = (browser: number, cdn: number, stale: number) =>
  `public, max-age=${browser}, s-maxage=${cdn}, stale-while-revalidate=${stale}`;

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed' }, 'no-store');
  const params = new URL(req.url, 'http://localhost').searchParams;
  const get = (k: string, max = 160) => (params.get(k) || '').trim().slice(0, max);
  const missing = (what: string) => send(res, 400, { error: `Missing or invalid "${what}"` }, 'no-store');

  try {
    switch (get('action')) {
      case 'library':
        // The app asks with ?v=<content hash>, so that URL never changes meaning
        return send(res, 200, { tracks: libraryIndex() }, get('v') ? 'public, max-age=31536000, immutable' : cached(5 * MIN, DAY, 7 * DAY));

      case 'lyrics': {
        const title = get('title');
        const artist = get('artist');
        if (!title) return missing('title');
        const data = await getLyrics(artist, title, Math.max(0, Number(get('duration')) || 0), get('id'));
        const found = data.match !== 'none' || data.instrumental;
        return send(res, 200, data, found ? cached(DAY, 30 * DAY, 30 * DAY) : cached(HOUR, 6 * HOUR, DAY));
      }

      case 'home': {
        const data = await getHome();
        return send(res, 200, data, data.partial ? cached(MIN, 2 * MIN, DAY) : cached(5 * MIN, 30 * MIN, DAY));
      }

      case 'genre': {
        const id = get('id');
        if (!/^\d+$/.test(id)) return missing('id');
        return send(res, 200, await getGenre(id), cached(30 * MIN, HOUR, 7 * DAY));
      }

      case 'search': {
        const q = get('q', 100);
        if (q.length < 2) return missing('q');
        const limit = Math.min(50, Math.max(1, Number(get('limit')) || 24));
        const type = get('type');
        if (type !== 'artists' && type !== 'albums') {
          const { items, partial } = await searchTracks(q, limit);
          return send(res, 200, { items, partial }, partial ? cached(MIN, 2 * MIN, HOUR) : cached(30 * MIN, 6 * HOUR, 7 * DAY));
        }
        const items = type === 'artists' ? await searchArtists(q) : await searchAlbums(q, limit);
        return send(res, 200, { items }, cached(30 * MIN, 6 * HOUR, 7 * DAY));
      }

      case 'artist': {
        const name = get('name');
        if (!name) return missing('name');
        const data = await getArtist(name, /^\d+$/.test(get('id')) ? get('id') : '');
        return send(res, 200, data, data.tracks.length ? cached(HOUR, DAY, 7 * DAY) : cached(MIN, 10 * MIN, HOUR));
      }

      // Which of several artists with one name sings this song
      case 'similar': {
        const artist = get('artist');
        const title = get('title');
        if (!artist || !title) return missing('artist/title');
        const { tracks, partial } = await getSimilar(artist, title, get('genre'));
        return send(res, 200, { tracks, partial }, partial ? cached(MIN, 10 * MIN, DAY) : cached(6 * HOUR, DAY, 14 * DAY));
      }

      case 'artistid': {
        const name = get('name');
        const song = get('song');
        if (!name || !song) return missing('name/song');
        const rows: any[] = (await deezer(`search?q=${enc(`${name} ${parseTitle(song).text}`)}&limit=25`, DAY)).data || [];
        const hit = rows.find((r) => sameSong({ artist: String(r.artist?.name || ''), title: String(r.title || '') }, { artist: name, title: song }));
        return send(res, 200, { id: hit?.artist?.id ? String(hit.artist.id) : null, name: hit?.artist?.name || null }, cached(DAY, 7 * DAY, 30 * DAY));
      }

      case 'discography': {
        const name = get('name');
        if (!name) return missing('name');
        return send(res, 200, { items: await getDiscography(name, /^\d+$/.test(get('id')) ? get('id') : '') }, cached(HOUR, DAY, 7 * DAY));
      }

      case 'portrait': {
        const name = get('name');
        if (!name) return missing('name');
        return send(res, 200, await getPortrait(name, /^\d+$/.test(get('id')) ? get('id') : ''), cached(DAY, 7 * DAY, 30 * DAY));
      }

      case 'album': {
        const id = get('id');
        if (!/^(dz)?\d+$/.test(id)) return missing('id');
        const data = await getAlbum(id);
        return send(res, 200, data, data.tracks.length ? cached(DAY, 7 * DAY, 30 * DAY) : cached(MIN, 10 * MIN, HOUR));
      }

      default:
        return missing('action');
    }
  } catch (err: any) {
    console.error('[music]', get('action'), err?.message);
    return send(res, err instanceof UpstreamError ? 502 : 500, { error: 'Music data is unreachable right now' }, 'no-store');
  }
}
