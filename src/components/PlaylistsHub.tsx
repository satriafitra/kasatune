/**
 * PlaylistsHub: every user playlist as a card, plus "create playlist".
 * Also exports the shared playlist cover components.
 */

import React from 'react';
import { Heart, ListMusic, Plus } from 'lucide-react';
import type { UserPlaylist } from '../hooks/usePlaylists';
import { sizedImage } from '../utils/format';

interface PlaylistsHubProps {
  playlists: UserPlaylist[];
  likedCount: number;
  favoritesCoverUrl?: string;
  favoritesName?: string;
  onOpenPlaylist: (id: string) => void;
  onOpenFavorites: () => void;
  onCreatePlaylist: () => void;
}

/** Custom cover, else a 2x2 mosaic of song covers, else a single cover / icon. */
export const PlaylistCover: React.FC<{ playlist: UserPlaylist; className?: string; ignoreCustom?: boolean }> = ({
  playlist,
  className = '',
  ignoreCustom = false,
}) => {
  const covers = Array.from(new Set(playlist.tracks.map((t) => t.coverUrl).filter(Boolean))).slice(0, 4);
  return (
    <div className={`relative overflow-hidden bg-[#141418] ${className}`}>
      {playlist.coverUrl && !ignoreCustom ? (
        <img src={playlist.coverUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
      ) : covers.length >= 4 ? (
        <div className="grid grid-cols-2 grid-rows-2 w-full h-full">
          {covers.map((c) => (
            <img key={c} src={sizedImage(c, 120)} alt="" loading="lazy" className="w-full h-full object-cover" />
          ))}
        </div>
      ) : covers.length > 0 ? (
        <img src={sizedImage(covers[0], 260)} alt="" loading="lazy" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <ListMusic className="w-1/4 h-1/4 text-[#8E8E93]" aria-hidden="true" />
        </div>
      )}
    </div>
  );
};

/** The stock photo Favorites starts with is not a cover the user chose. */
export const isCustomFavoritesCover = (url?: string): url is string =>
  Boolean(url) && !url!.includes('photo-1511671782779');

/** Favorites artwork: the user's own photo, else the accent heart tile. */
export const FavoritesCover: React.FC<{ coverUrl?: string; className?: string }> = ({ coverUrl, className = '' }) =>
  isCustomFavoritesCover(coverUrl) ? (
    <div className={`relative overflow-hidden bg-[#141418] ${className}`}>
      <img src={coverUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
    </div>
  ) : (
    <div className={`relative overflow-hidden bg-gradient-to-br from-[#FF7A45] to-[#B3330A] flex items-center justify-center ${className}`}>
      <Heart className="w-1/4 h-1/4 text-white fill-white" aria-hidden="true" />
    </div>
  );

export const PlaylistsHub: React.FC<PlaylistsHubProps> = ({
  playlists,
  likedCount,
  favoritesCoverUrl,
  favoritesName = 'Liked Songs',
  onOpenPlaylist,
  onOpenFavorites,
  onCreatePlaylist,
}) => (
  <div className="w-full h-full overflow-y-auto overflow-x-hidden custom-scrollbar">
    <div className="k-page-in max-w-[1180px] mx-auto px-4 sm:px-8 pt-5 sm:pt-10 pb-28 md:pb-28 space-y-6 sm:space-y-8">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[26px] sm:text-4xl font-bold text-[#FAFAFA] tracking-tight leading-tight">Playlists</h1>
          <p className="text-[13px] sm:text-sm text-[#8E8E93] mt-0.5">
            {playlists.length > 0 ? `${playlists.length} ${playlists.length === 1 ? 'playlist' : 'playlists'} by you` : 'Gather songs for every mood'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreatePlaylist}
          className="k-press h-10 pl-3 pr-4 rounded-full bg-[#FF5E2B] hover:bg-[#FF7A4F] text-[#050507] text-[13px] font-semibold flex items-center gap-1.5 flex-shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
          New
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-4 sm:gap-x-5 gap-y-6 sm:gap-y-7">
        <button type="button" onClick={onOpenFavorites} className="k-card group text-left space-y-2.5 min-w-0">
          <FavoritesCover coverUrl={favoritesCoverUrl} className="k-card-art aspect-square rounded-2xl" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#FAFAFA] group-hover:text-[#FF5E2B] transition-colors duration-200 truncate">{favoritesName}</p>
            <p className="text-xs text-[#8E8E93] tabular-nums">{likedCount} {likedCount === 1 ? 'song' : 'songs'}</p>
          </div>
        </button>

        {playlists.map((p) => (
          <button key={p.id} type="button" onClick={() => onOpenPlaylist(p.id)} className="k-card group text-left space-y-2.5 min-w-0">
            <PlaylistCover playlist={p} className="k-card-art aspect-square rounded-2xl" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#FAFAFA] group-hover:text-[#FF5E2B] transition-colors duration-200 truncate">{p.name}</p>
              <p className="text-xs text-[#8E8E93] tabular-nums">{p.tracks.length} {p.tracks.length === 1 ? 'song' : 'songs'}</p>
            </div>
          </button>
        ))}

        <button
          type="button"
          onClick={onCreatePlaylist}
          className="k-card group text-left space-y-2.5 min-w-0"
          aria-label="Create new playlist"
        >
          <div className="k-card-art aspect-square rounded-2xl border border-dashed border-[var(--k-track)] flex items-center justify-center text-[#8E8E93] group-hover:text-[#FF5E2B] group-hover:border-[#FF5E2B]/60 transition-colors">
            <Plus className="w-8 h-8" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-[#8E8E93]">Create playlist</p>
        </button>
      </div>

      {playlists.length === 0 && (
        <p className="text-[13px] text-[#8E8E93] max-w-md leading-relaxed">
          Tip: tap <span className="font-semibold text-[#FAFAFA]">⋯</span> on any song, then choose{' '}
          <span className="font-semibold text-[#FAFAFA]">Add to playlist</span>.
        </p>
      )}
    </div>
  </div>
);
