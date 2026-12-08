/**
 * PlaylistsHub: every user playlist as a card, plus "create playlist".
 * Favorites keep their own page; this lists the playlists made by the user.
 */

import React, { useState } from 'react';
import { Heart, ListMusic, Plus } from 'lucide-react';
import type { UserPlaylist } from '../hooks/usePlaylists';

interface PlaylistsHubProps {
  playlists: UserPlaylist[];
  likedCount: number;
  onOpenPlaylist: (id: string) => void;
  onOpenFavorites: () => void;
  onCreatePlaylist: (name: string) => string;
}

/** 2x2 mosaic of the first distinct covers, or a single cover / icon. */
export const PlaylistCover: React.FC<{ playlist: UserPlaylist; className?: string }> = ({ playlist, className = '' }) => {
  const covers = Array.from(new Set(playlist.tracks.map((t) => t.coverUrl).filter(Boolean))).slice(0, 4);
  return (
    <div className={`relative overflow-hidden bg-[#141418] ${className}`}>
      {covers.length >= 4 ? (
        <div className="grid grid-cols-2 grid-rows-2 w-full h-full">
          {covers.map((c) => (
            <img key={c} src={c} alt="" loading="lazy" className="w-full h-full object-cover" />
          ))}
        </div>
      ) : covers.length > 0 ? (
        <img src={covers[0]} alt="" loading="lazy" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <ListMusic className="w-1/4 h-1/4 text-[#8E8E93]" aria-hidden="true" />
        </div>
      )}
    </div>
  );
};

export const PlaylistsHub: React.FC<PlaylistsHubProps> = ({
  playlists,
  likedCount,
  onOpenPlaylist,
  onOpenFavorites,
  onCreatePlaylist,
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    const id = onCreatePlaylist(clean);
    setName('');
    setIsCreating(false);
    onOpenPlaylist(id);
  };

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden custom-scrollbar">
      <div className="k-page-in max-w-[1180px] mx-auto px-4 sm:px-8 pt-6 sm:pt-10 pb-36 md:pb-28 space-y-8">
        <div className="flex items-end justify-between gap-4 border-b border-white/[0.06] pb-5">
          <div>
            <h1 className="text-2xl sm:text-4xl font-bold text-[#FAFAFA] tracking-tight">Playlist</h1>
            <p className="text-xs sm:text-sm text-[#8E8E93] mt-1">
              {playlists.length > 0 ? `${playlists.length} playlist buatanmu` : 'Kumpulkan lagu sesuai suasana hatimu'}
            </p>
          </div>
          {!isCreating && (
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              className="k-press h-10 px-4 rounded-full bg-[#FF6B35] hover:bg-[#FF8352] text-[#050507] text-xs font-semibold flex items-center gap-1.5 flex-shrink-0"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
              Playlist baru
            </button>
          )}
        </div>

        {isCreating && (
          <form onSubmit={submit} className="k-page-in flex flex-col sm:flex-row gap-2.5 sm:items-center max-w-xl">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setIsCreating(false)}
              maxLength={80}
              placeholder="Nama playlist, mis. Teman Begadang"
              aria-label="Nama playlist baru"
              className="flex-1 h-11 px-4 rounded-xl bg-white/[0.04] border border-white/[0.08] text-sm text-[#FAFAFA] placeholder:text-[#8E8E93] outline-none focus:border-[#FF6B35] transition-colors"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={!name.trim()}
                className="k-press h-11 px-5 rounded-xl bg-[#FF6B35] text-[#050507] text-sm font-semibold disabled:opacity-40"
              >
                Buat
              </button>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="k-press h-11 px-4 rounded-xl border border-white/[0.08] text-sm text-[#8E8E93] hover:text-[#FAFAFA]"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-5 gap-y-7">
          {/* Favorites always first */}
          <button type="button" onClick={onOpenFavorites} className="k-card group text-left space-y-3">
            <div className="k-card-art aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-[#FF6B35] to-[#B8360C] flex items-center justify-center">
              <Heart className="w-1/4 h-1/4 text-white fill-white" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#FAFAFA] group-hover:text-[#FF6B35] transition-colors duration-200 truncate">
                Favorit
              </p>
              <p className="text-xs text-[#8E8E93] tabular-nums">{likedCount} lagu</p>
            </div>
          </button>

          {playlists.map((p) => (
            <button key={p.id} type="button" onClick={() => onOpenPlaylist(p.id)} className="k-card group text-left space-y-3">
              <PlaylistCover playlist={p} className="k-card-art aspect-square rounded-2xl" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#FAFAFA] group-hover:text-[#FF6B35] transition-colors duration-200 truncate">
                  {p.name}
                </p>
                <p className="text-xs text-[#8E8E93] tabular-nums">{p.tracks.length} lagu</p>
              </div>
            </button>
          ))}
        </div>

        {playlists.length === 0 && !isCreating && (
          <p className="text-sm text-[#8E8E93] max-w-md">
            Belum ada playlist. Buat playlist baru, atau tekan tombol <span className="font-semibold text-[#FAFAFA]">⋯</span> di
            lagu mana saja lalu pilih <span className="font-semibold text-[#FAFAFA]">Tambah ke playlist</span>.
          </p>
        )}
      </div>
    </div>
  );
};
