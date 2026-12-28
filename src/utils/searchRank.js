/**
 * Search order: how well a song fits what was typed. Used by /api/music and by
 * the app, so both show the same song first (plain JS, like songIdentity.js).
 */
import { artistCredits, parseTitle, songKey, squash, words } from './songIdentity.js';

const clean = (q) => String(q || '').replace(/vender/gi, 'vander');
const hasOtherScript = (s) => /[^\p{Script=Latin}\p{N}\p{P}\p{S}\p{Z}\p{M}]/u.test(s);

/** At most `max` typing mistakes between two texts. */
function isClose(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...next) > max) return false;
    row = next;
  }
  return row[b.length] <= max;
}

/**
 * 4 = the title, the artist, or both together are exactly the search
 * 3 = the title or artist starts with it, or it is a small typing mistake
 * 2 = every word is in title + artist
 * 1 = only parts of words, or the album     0 = no visible link
 */
export function matchLevel(query, track) {
  const q = clean(query);
  const flat = squash(q);
  const asked = words(q);
  if (!flat || !track?.title) return 0;
  const title = parseTitle(track.title);
  const credits = artistCredits(track.artist);
  // One artist name, not a title like "Beauty and the Beast"
  const asCredits = artistCredits(q);
  const artistQuery = asCredits.length === 1 && !/[([]/.test(q) ? asCredits[0] : flat;

  // "song (live)" fits less than "song", unless that version was asked for
  const versionAsked = !title.version || title.version.split('+').some((v) => flat.includes(v)) || squash(track.title) === flat;
  const other = versionAsked ? 0 : 0.8;
  // "UKNO" fits "ukno" a little better than "U Kno"
  const spaced = asked.join(' ');
  if (title.names.includes(flat) || squash(track.title) === flat) return (words(title.text).join(' ') === spaced ? 4.2 : 4) - other;
  if (credits[0] === artistQuery || squash(track.artist) === flat) return 4 - other;
  if (title.names.some((n) => credits.some((c) => n + c === flat || c + n === flat))) return 4 - other;

  const startsWith = (list) => asked.every((w, i) => (i === asked.length - 1 ? (list[i] || '').startsWith(w) : list[i] === w));
  const both = title.names.flatMap((n) => credits.flatMap((c) => [n + c, c + n]));
  const mistakes = flat.length >= 9 ? 2 : flat.length >= 5 ? 1 : 0;
  if (mistakes && [...title.names, ...credits, ...both].some((n) => isClose(n, flat, mistakes))) return 3 - other;
  if (startsWith(words(track.title)) || startsWith(words(track.artist))) return 3 - other;
  if (credits.includes(artistQuery)) return 2.5 - other;

  const hay = [...words(track.title), ...words(track.artist)];
  if (asked.every((w) => hay.some((h) => h.startsWith(w)))) return 2 - other;
  const glued = squash(`${track.title}${track.artist}`);
  if (asked.every((w) => glued.includes(squash(w))) || squash(track.album).includes(flat)) return 1;
  return 0;
}

/**
 * One list out of several sources. How well a song fits counts most, then how
 * popular it is (so an original comes before its covers), then the order of the
 * sources. `sources`: [{ songs, bonus }], the first one that has a song provides it.
 */
export function rankSongs(query, sources, limit = 20) {
  const found = new Map();
  for (const { songs, bonus = 0 } of sources) {
    songs.forEach((track, i) => {
      const key = songKey(track);
      const seen = found.get(key);
      if (seen) {
        seen.order += 1 / (5 + i);
        seen.popularity = Math.max(seen.popularity, track.popularity || 0);
        return;
      }
      let level = matchLevel(query, track);
      // A title in another script cannot be compared: trust the source's first answers
      if (level === 0 && i < 3 && !hasOtherScript(query) && hasOtherScript(track.title)) level = 2;
      found.set(key, { track, level, bonus, order: 1 / (5 + i), popularity: track.popularity || 0 });
    });
  }
  // Only one service tells how popular a song is: a known artist's song without a
  // number still comes before a cover by somebody else
  const known = new Map();
  const liked = new Map(); // artists of the listener or the catalogue
  for (const s of found.values()) {
    const who = artistCredits(s.track.artist)[0];
    known.set(who, Math.max(known.get(who) || 0, s.popularity));
    liked.set(who, Math.max(liked.get(who) || 0, s.bonus / 2));
  }
  const score = (s) => {
    const who = artistCredits(s.track.artist)[0];
    const bonus = Math.max(s.level >= 3 ? s.bonus : s.bonus / 2, liked.get(who));
    return s.level + bonus + Math.max(s.popularity, 0.8 * known.get(who)) + s.order;
  };
  const all = [...found.values()].sort((a, b) => score(b) - score(a));
  // With good answers, leave out the unrelated ones; without, they may still be a misspelling
  const good = all.some((s) => s.level >= 2);
  return all.filter((s) => !good || s.level > 0).slice(0, limit).map((s) => s.track);
}
