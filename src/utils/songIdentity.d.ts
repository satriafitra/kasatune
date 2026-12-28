export function squash(s: string | null | undefined): string;
export function words(s: string | null | undefined): string[];
export function artistCredits(artist: string | null | undefined): string[];
export function hasNamesake(artist: string): boolean;
export function sameArtist(a: string | null | undefined, b: string | null | undefined): boolean;
export function mainArtist(artist: string | null | undefined): string;
export interface ParsedTitle {
  names: string[];
  main: string;
  version: string;
  text: string;
}
export function parseTitle(title: string | null | undefined): ParsedTitle;
export function sameTitle(a: string | null | undefined, b: string | null | undefined): boolean;
export function sameSong(a: { title: string; artist: string }, b: { title: string; artist: string }): boolean;
export function songKey(t: { title: string; artist: string }): string;
export function hasPhrase(text: string, phrase: string): boolean;
export interface WantedSong {
  artist: string;
  title: string;
  durationSec: number;
  artistNames?: string[];
  titleNames?: string[];
}
export function scoreSource(want: WantedSong, got: { title: string; by?: string; sec?: number }): number;
