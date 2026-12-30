export interface SearchableSong {
  title: string;
  artist: string;
  album?: string;
  /** 0 to 1 */
  popularity?: number;
}
export function matchLevel(query: string, track: SearchableSong): number;
export function rankSongs<T extends SearchableSong>(query: string, sources: Array<{ songs: T[]; bonus?: number; lead?: number }>, limit?: number): T[];
