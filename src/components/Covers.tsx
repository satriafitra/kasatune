/** Artwork of a playlist and of Liked Songs. */
import React from 'react';
import { Heart, ListMusic } from 'lucide-react';
import type { UserPlaylist } from '../hooks/usePlaylists';
import { sizedImage } from '../utils/format';

const FULL = 'w-full h-full object-cover';

/** Custom cover, else a 2x2 mosaic of song covers, else a single cover / icon. */
export const PlaylistCover: React.FC<{ playlist: UserPlaylist; className?: string; ignoreCustom?: boolean }> = ({ playlist, className = 'w-full h-full', ignoreCustom = false }) => {
  const covers = Array.from(new Set(playlist.tracks.map((t) => t.coverUrl).filter(Boolean))).slice(0, 4);
  return (
    <span className={`relative block overflow-hidden bg-raised ${className}`}>
      {playlist.coverUrl && !ignoreCustom ? (
        <img src={playlist.coverUrl} alt="" loading="lazy" className={FULL} />
      ) : covers.length >= 4 ? (
        <span className="grid grid-cols-2 grid-rows-2 w-full h-full">
          {covers.map((c) => (
            <img key={c} src={sizedImage(c, 120)} alt="" loading="lazy" className={FULL} />
          ))}
        </span>
      ) : covers.length > 0 ? (
        <img src={sizedImage(covers[0], 260)} alt="" loading="lazy" className={FULL} />
      ) : (
        <span className="w-full h-full flex items-center justify-center">
          <ListMusic className="w-1/4 h-1/4 text-muted" aria-hidden="true" />
        </span>
      )}
    </span>
  );
};

/** The stock photo Favorites starts with is not a cover the user chose. */
export const isCustomFavoritesCover = (url?: string): url is string => Boolean(url) && !url!.includes('photo-1511671782779');

/** Liked Songs: the user's own photo, else a plain vermilion sleeve with a heart. */
export const FavoritesCover: React.FC<{ coverUrl?: string; className?: string }> = ({ coverUrl, className = 'w-full h-full' }) => (
  <span className={`relative overflow-hidden flex items-center justify-center bg-accent text-[var(--k-on-accent)] ${className}`}>
    {isCustomFavoritesCover(coverUrl) ? <img src={coverUrl} alt="" loading="lazy" className={FULL} /> : <Heart className="w-[38%] h-[38%] fill-current" aria-hidden="true" />}
  </span>
);
