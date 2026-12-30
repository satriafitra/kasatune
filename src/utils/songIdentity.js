/**
 * Song identity: the one place that decides whether two names mean the same
 * artist, and whether two titles mean the same recording. Used by the app and
 * by /api (plain JS, so Vercel, Vite and Node all load the same file).
 *
 * Names are compared as whole credits, never as substrings: "Drake" is not
 * "Nick Drake", "Eve" is not "Steve", and "Song (Live)" is not "Song".
 */

/** Artists that are published under names in different scripts. */
const ARTIST_ALIASES = [
  ['tsukuyomi', '月詠み'],
  ['aihiguchi', 'ヒグチアイ'],
  ['ikizulive', 'いきづらい部'],
  ['yorushika', 'ヨルシカ'],
  ['hearts2hearts', 'h2h'],
  ['vander', 'vandereism', 'vender'],
  ['richbrian', 'richchigga'],
];

/**
 * Catalogue artists whose exact name also belongs to another known artist: the
 * catalogue's Eve sings "Kaikai Kitan", the other one is a rapper.
 */
const SHARED_NAMES = ['eve'];

/** Lowercase letters and digits only ("Dat $tick" -> "datstick"). */
export const squash = (s) =>
  String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\$/g, 's')
    .replace(/[^\p{L}\p{N}]/gu, '');

/** Words of a text, for matching inside longer titles. */
export const words = (s) =>
  String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\$/g, 's')
    .replace(/['’`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

// ---------------------------------------------------------------------------
// Artists
// ---------------------------------------------------------------------------
const CREDIT_SEPARATOR = /\s*(?:[,;/&、×]|\s(?:feat|ft|featuring|with|and|x|vs)\.?\s)\s*/i;
const noArticle = (s) => (s.length > 6 && s.startsWith('the') ? s.slice(3) : s);
const aliasGroup = (name) => ARTIST_ALIASES.find((g) => g.includes(name))?.[0] || name;

const creditCache = new Map();

/** Every name credited in an artist line, main artist first. */
export function artistCredits(artist) {
  const key = String(artist || '');
  const hit = creditCache.get(key);
  if (hit) return hit;
  const names = new Set();
  const add = (s) => {
    const n = squash(s);
    if (n) names.add(aliasGroup(noArticle(n)));
  };
  // "Ai Higuchi (ヒグチアイ)": the bracket is another name of the same artist
  const [outside, ...inside] = [key.replace(/[([].*?[)\]]/g, ' '), ...[...key.matchAll(/[([](.*?)[)\]]/g)].map((m) => m[1])];
  for (const text of [outside, ...inside]) {
    const parts = text.replace(/^\s*(?:feat|ft)\.?\s/i, '').split(CREDIT_SEPARATOR).filter(Boolean);
    parts.forEach(add);
    // Names that contain a separator themselves: "Tyler, The Creator", "Simon & Garfunkel"
    for (let i = 0; i < parts.length; i++) for (let j = i + 2; j <= Math.min(parts.length, i + 4); j++) add(parts.slice(i, j).join(' '));
  }
  const list = [...names];
  if (creditCache.size > 3000) creditCache.clear();
  creditCache.set(key, list);
  return list;
}

/** True when the two artist lines share a credited artist. */
export function sameArtist(a, b) {
  const x = artistCredits(a);
  if (x.length === 0) return false;
  const y = new Set(artistCredits(b));
  return x.some((n) => y.has(n));
}

/** The name alone does not tell which artist is meant. */
export const hasNamesake = (artist) => SHARED_NAMES.includes(artistCredits(artist)[0]);

export const mainArtist = (artist) =>
  String(artist || '').replace(/\(.*?\)/g, ' ').split(CREDIT_SEPARATOR)[0].trim() || String(artist || '').trim();

// ---------------------------------------------------------------------------
// Titles
// ---------------------------------------------------------------------------
/** Another recording of the song. */
const VERSION =
  /\b(live|unplugged|acoustic|remix(?:es)?|re-?mix|mix|demo|instrumental|inst|karaoke|off vocal|a ?cappella|sped up|speed up|slowed|reverb|nightcore|cover|tribute|parody|orchestral|piano|session|sessions|first take|tv size|short|extended|edit|re-?recorded|rework|bootleg|mashup|lo-?fi|8d|solo|(?:english|japanese|korean|chinese|spanish|indonesian|jp|eng|kor)(?: ver\w*\.?)?|(?:\w+ )?ver(?:sion|\.)?|taylors version)\b/i;
/** Notes that do not change which recording it is. */
const NOTE = /\b(remaster(?:ed)?|explicit|clean|deluxe|bonus track|original(?: mix| version)?|album version|single version|official|audio|video|mv|lyrics?|visuali[sz]er|soundtrack|from ["“']?(?!the first take))\b/i;
const CREDIT = /^\s*(?:feat|ft|featuring|with|prod)\b/i;

const titleCache = new Map();

/** Splits a title into its possible names and its version, e.g. "Song (Live)" -> {names:["song"], version:"live"}. */
export function parseTitle(title) {
  const raw = String(title || '').trim();
  const hit = titleCache.get(raw);
  if (hit) return hit;
  const alt = [];
  const version = [];
  /** Files a bracket or a " - " part; returns true when it is just more of the title. */
  const isTitle = (part) => {
    if (CREDIT.test(part)) return false;
    if (NOTE.test(part) && !/\b(live|remix|acoustic|demo)\b/i.test(part)) return false;
    if (!VERSION.test(part)) return true;
    version.push(squash(part));
    return false;
  };
  let base = raw.replace(/[([【]([^)\]】]*)[)\]】]/g, (_, inner) => {
    if (isTitle(inner)) alt.push(squash(inner));
    return ' ';
  });
  const [head, ...tails] = base.split(/\s+[-–—]\s+/);
  if (head.trim()) base = [head, ...tails.filter(isTitle)].join(' ');
  base = base.replace(/\s(?:feat|ft)\.?\s.*$/i, '');
  const main = squash(base);
  const names = main ? [main, ...alt, main + alt.join('')] : [squash(raw)];
  const parsed = { names: [...new Set(names.filter(Boolean))], main: main || squash(raw), version: version.sort().join('+'), text: base.trim() || raw };
  if (titleCache.size > 3000) titleCache.clear();
  titleCache.set(raw, parsed);
  return parsed;
}

/** Same song and same version ("Remastered", "feat. X" and translations in brackets do not matter). */
export function sameTitle(a, b) {
  const x = parseTitle(a);
  const y = parseTitle(b);
  return x.version === y.version && x.names.some((n) => y.names.includes(n));
}

export const sameSong = (a, b) => sameTitle(a.title, b.title) && sameArtist(a.artist, b.artist);

/** One key per recording, for removing duplicates from a list. */
export const songKey = (t) => {
  const p = parseTitle(t.title);
  return `${artistCredits(t.artist)[0] || ''}|${p.main}|${p.version}`;
};

// ---------------------------------------------------------------------------
// Search results (YouTube, SoundCloud, archive.org, Bilibili)
// ---------------------------------------------------------------------------
const SOURCE_VERSION =
  /\b(live|unplugged|acoustic|remix|flip|bootleg|mashup|medley|demo|instrumental|karaoke|backing track|minus one|off vocal|no vocals?|tanpa vokal|a ?cappella|sped up|speed up|spedup|slowed|reverb|nightcore|8d|cover(?:ed)?|tribute|parody|reaction|tutorial|how to play|fingerstyle|piano|guitar|drum|bass|violin|cello|music box|lo-?fi|orchestral?|first take|dance practice|choreography|dance ver(?:sion)?|tv size|short ver|extended|edit|rework|concert|fancam|teaser|trailer|preview|snippet|ringtone|1 hour|10 hours|loop|full album|playlist|compilation|best of|megamix|dj|amapiano|dangdut|koplo|solo|fan ?made|ai cover|osu|amv|bass boosted|low pitch|english ver(?:sion)?|japanese ver(?:sion)?|korean ver(?:sion)?|chinese ver(?:sion)?|(?!(?:album|original|single|official|studio|full|main|explicit|clean|audio|video|lyrics?|music|lp|cd|the|a|this|standard|remaster(?:ed)?)\b)[\w']+ version)\b/gi;
const SOURCE_VERSION_ASIAN = /カラオケ|ニコカラ|歌ってみた|弾いてみた|ピアノ|翻唱|伴奏|钢琴|现场|演唱会|커버|노래방/g;

const versionWords = (s) => {
  const t = String(s || '').normalize('NFKC').toLowerCase().replace(/[’`]/g, "'").replace(/\bre-mix/g, 'remix').replace(/[-_]/g, ' ');
  return new Set([...(t.match(SOURCE_VERSION) || []), ...(t.match(SOURCE_VERSION_ASIAN) || [])].map((w) => w.replace(/\s+/g, ' ').replace(/^covered$/, 'cover')));
};

/** The name appears as whole words inside the text (CJK text has no spaces, so there any position counts). */
export function hasPhrase(text, phrase) {
  const p = words(phrase);
  if (p.length === 0) return false;
  const joined = p.join('');
  if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(joined)) return joined.length > 1 && squash(text).includes(joined);
  const t = words(text);
  for (let i = 0; i < t.length; i++) {
    let s = '';
    for (let j = i; j < t.length && s.length < joined.length; j++) s += t[j];
    if (s === joined) return true;
  }
  return false;
}

/** Names to look for inside a search result. */
function searchNames(title, extra) {
  const p = parseTitle(title);
  const brackets = [...String(title).matchAll(/[([]([^)\]]*)[)\]]/g)].map((m) => m[1]).filter((s) => !CREDIT.test(s) && !NOTE.test(s) && !VERSION.test(s));
  return [p.text, ...(p.text === title ? [] : brackets.filter((b) => squash(b).length > 3)), ...(extra || [])];
}

/**
 * Is this search result the wanted recording? Returns a score, or -1 when the
 * artist, the title, the version or the length does not fit. There is no "closest
 * guess": playing nothing is better than playing somebody else's song.
 *
 * want: { artist, title, durationSec, artistNames?, titleNames? }
 * got:  { title, by, sec }   `by` = channel / uploader / creator
 */
export function scoreSource(want, got) {
  const channel = String(got.by || '').replace(/\s*-\s*topic$/i, '').replace(/vevo$/i, '').trim();
  const by = channel.replace(/\bofficial\b/gi, ' ').trim();
  const text = String(got.title || '');

  const artistNames = [mainArtist(want.artist), ...(want.artistNames || [])].filter(Boolean);
  // The whole credit counts too: "Iwan Fals & Swami" is listed under "Swami" as well
  const byArtist = [want.artist, ...artistNames].some((n) => n && (sameArtist(by, n) || sameArtist(channel, n) || squash(by) === squash(n)));
  const inTitle = [want.artist, ...artistNames].some((n) => hasPhrase(text, n));
  const loosely = artistNames.some((n) => hasPhrase(by, n));
  if (want.artist && !byArtist && !inTitle && !loosely) return -1;

  const names = searchNames(want.title, want.titleNames);
  const found = names.find((n) => hasPhrase(text, n));
  if (!found) return -1;

  // A version nobody asked for (or a missing one that was asked for)
  const asked = versionWords(`${want.title} ${want.artist}`);
  const offered = versionWords(text);
  for (const v of offered) if (!asked.has(v)) return -1;
  for (const v of asked) if (!offered.has(v) && !versionWords(want.artist).has(v) && !hasPhrase(parseTitle(want.title).text, v)) return -1;

  let score = 100;
  const diff = want.durationSec > 30 && got.sec > 0 ? Math.abs(got.sec - want.durationSec) : null;
  if (diff !== null) {
    if (diff > 12) return -1;
    // Synced lyrics are timed for one recording, so the length weighs most
    score += diff <= 2 ? 90 : diff <= 4 ? 60 : 10 - diff * 5;
  } else if (got.sec > 0 && (got.sec < 45 || got.sec > 660)) return -1;

  if (/-\s*topic$/i.test(got.by || '')) score += 90;
  if (byArtist) score += 70;
  else if (inTitle) score += 25;
  if (/official audio|\(audio\)/i.test(text)) score += 25;
  else if (/official/i.test(text)) score += 10;

  // Words that belong to neither the song nor the artist hint at another song
  const known = new Set([...words(want.title), ...words(want.artist), ...artistNames.flatMap(words), ...names.flatMap(words), ...words(by)]);
  const filler = /^(official|audio|video|music|lyrics?|lirik|mv|m|v|hd|hq|4k|full|song|feat|ft|prod|by|the|and|x|with|visualizer|album|version|original|remaster(ed)?|\d{4})$/;
  const rest = words(text).filter((w) => !known.has(w) && !filler.test(w));
  return score - Math.min(60, rest.length * 8);
}
