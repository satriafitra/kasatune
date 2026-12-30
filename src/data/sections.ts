/** Which songs belong to a built-in section (Home, an artist of the catalogue, ...). */
import type { BackendRadioheadTrack } from '../api/backend';
import { sameArtist } from '../utils/songIdentity';

export type AlbumFilterType =
  | 'home'
  | 'friend'
  | 'all'
  | 'favorites'
  | 'sheilaon7'
  | 'radiohead'
  | 'Pablo Honey'
  | 'The Bends'
  | 'OK Computer'
  | 'Kid A'
  | 'Amnesiac'
  | 'Hail to the Thief'
  | 'In Rainbows'
  | 'The King of Limbs'
  | 'A Moon Shaped Pool'
  | 'jkt48'
  | 'leserafim'
  | 'twice'
  | 'aespa'
  | 'h2h'
  | 'RUNW'
  | 'riskiinrahim'
  | 'vander'
  | 'playboicarti'
  | 'drake'
  | 'brunomars'
  | 'akumanoko'
  | string;

export const SECTION_ARTISTS: Record<string, string> = {
  friend: 'Liella!, OxT, Yorushika, Kanaria, YOASOBI, Eve, Roselia, IKIZULIVE!, Tsukuyomi',
  sheilaon7: 'Sheila On 7',
  radiohead: 'Radiohead',
  jkt48: 'JKT48',
  leserafim: 'LE SSERAFIM',
  twice: 'TWICE',
  aespa: 'aespa',
  h2h: 'Hearts2Hearts',
  RUNW: 'Lady Gaga, Doechii',
  riskiinrahim: 'Riski Inrahim',
  vander: 'vander!',
  vender: 'vander!',
  richbrian: 'Rich Brian',
  playboicarti: 'Playboi Carti',
  drake: 'Drake',
  brunomars: 'Bruno Mars',
  akumanoko: 'Ai Higuchi',
};

export const matchesAlbumFilter = (
  track: BackendRadioheadTrack,
  activeAlbum: AlbumFilterType,
  likedTrackIds?: string[]
): boolean => {
  if (activeAlbum === 'favorites') {
    return likedTrackIds ? likedTrackIds.includes(track.id) : false;
  }

  if (activeAlbum === 'all') return true;
  if (activeAlbum.startsWith('online-')) return false; // Managed exclusively via onlineAlbumTracks
  const artist = SECTION_ARTISTS[activeAlbum];
  if (artist) return sameArtist(track.artist, artist);

  return track.album.toLowerCase() === activeAlbum.toLowerCase();
};
