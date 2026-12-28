/** Order of the songs that play by themselves after a song (see hooks/useStation.ts). */
import type { BackendRadioheadTrack } from '../api/backend';
import { mainArtist, sameArtist, songKey, squash } from './songIdentity';

type Track = BackendRadioheadTrack;

/**
 * Random order, but never the same artist twice within three songs while others are left.
 * Songs in `heard` come last: they only return when everything else has played.
 */
export function mixTracks(pool: Track[], after: Track[], heard: Track[], random: () => number = Math.random): Track[] {
  const heardKeys = new Set(heard.map(songKey));
  const artistOf = (t: Track) => squash(mainArtist(t.artist));
  const seen = new Set(after.map(songKey));
  const unique = pool.filter((t) => {
    const k = songKey(t);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const shuffled = unique.map((t) => ({ t, at: random() + (heardKeys.has(songKey(t)) ? 1 : 0) })).sort((a, b) => a.at - b.at);

  const last = after.slice(-2).map(artistOf);
  const out: Track[] = [];
  while (shuffled.length > 0) {
    const recent = last.slice(-2);
    const group = shuffled[0].at >= 1;
    let i = shuffled.findIndex((s) => s.at >= 1 === group && !recent.includes(artistOf(s.t)));
    if (i < 0) i = 0;
    const [{ t }] = shuffled.splice(i, 1);
    out.push(t);
    last.push(artistOf(t));
  }
  return out;
}

/** Without a connection: songs of the same artist and the same corner of the catalogue. */
export function localSimilar(seed: Track, library: Track[]): Track[] {
  const own = library.filter((t) => sameArtist(mainArtist(t.artist), mainArtist(seed.artist)));
  const category = seed.category && seed.category !== 'online' ? seed.category : own[0]?.category;
  const group = [
    ['leserafim', 'aespa', 'h2h', 'twice'],
    ['vander', 'riskiinrahim', 'richbrian'],
    ['playboicarti', 'drake', 'richbrian'],
  ].filter((g) => g.includes(category || '')).flat();
  return library.filter((t) => own.includes(t) || (category && t.category === category) || group.includes(t.category || ''));
}
