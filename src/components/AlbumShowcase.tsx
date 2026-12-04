/**
 * AlbumShowcase Component
 * Obsidian dark artist/favorites/album showcase (#111114) with:
 * - Warm corner amber light bloom (.kasatune-amber-bloom) & seamless photo-to-canvas fade
 * - Inside-frame hover artwork zoom (.kasatune-photo)
 * - Accessible button rows + clearance above the floating glass PlayerBar dock
 */

import React, { useState } from 'react';
import {
  Play,
  Pause,
  Heart,
  Volume2,
  Pencil,
  Shuffle,
  Check,
  ListPlus,
} from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import type { AlbumColors } from '../hooks/useAlbumColor';
import type { AlbumFilterType } from './DiscordServerRail';
import type { CustomPlaylistData } from '../hooks/useCustomPlaylist';
import type { PinnedServerItem } from './AddAlbumModal';
import { computeRealtimeStreams, getMonthlyListeners, isSameTrack, isValidImageUrl } from '../api/liveSearch';

interface AlbumShowcaseProps {
  track: BackendRadioheadTrack | null;
  tracks: BackendRadioheadTrack[];
  activeTrackId: string;
  colors: AlbumColors;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSelectTrack: (track: BackendRadioheadTrack) => void;
  friendStandbyInfo?: {
    friendName: string;
    avatarUrl?: string;
    isStandby: boolean;
  };
  friendHeaderSlot?: React.ReactNode;
  activeAlbum?: AlbumFilterType;
  albumEntity?: PinnedServerItem | null;
  customPlaylist?: CustomPlaylistData;
  onOpenEditModal?: () => void;
  isLikedTrack?: (trackId: string) => boolean;
  onToggleLikeTrack?: (track: BackendRadioheadTrack) => void;
  onAddToQueue?: (track: BackendRadioheadTrack) => void;
  onToggleShuffle?: () => void;
  isShuffle?: boolean;
}

export const AlbumShowcase: React.FC<AlbumShowcaseProps> = ({
  track,
  tracks,
  activeTrackId,
  isPlaying,
  onTogglePlay,
  onSelectTrack,
  friendStandbyInfo,
  friendHeaderSlot,
  activeAlbum = 'favorites',
  albumEntity,
  customPlaylist,
  onOpenEditModal,
  isLikedTrack,
  onToggleLikeTrack,
  onAddToQueue,
  onToggleShuffle,
  isShuffle = false,
}) => {
  const [isFollowing, setIsFollowing] = useState(false);

  const isFavorites = activeAlbum === 'favorites';
  const isFriend = activeAlbum === 'friend';

  const isArtistView =
    !isFavorites &&
    !isFriend &&
    (albumEntity?.type === 'artist' ||
      activeAlbum === 'richbrian' ||
      activeAlbum === 'sheilaon7' ||
      activeAlbum === 'radiohead' ||
      activeAlbum === 'playboicarti' ||
      activeAlbum === 'drake' ||
      activeAlbum === 'brunomars' ||
      activeAlbum === 'jkt48' ||
      activeAlbum === 'leserafim' ||
      activeAlbum === 'twice' ||
      activeAlbum === 'aespa' ||
      activeAlbum === 'vander' ||
      activeAlbum === 'akumanoko' ||
      activeAlbum.startsWith('online-artist-') ||
      (tracks.length > 2 && tracks.every((t) => t.artist.toLowerCase() === tracks[0].artist.toLowerCase())));

  const artistName =
    albumEntity?.name ||
    albumEntity?.artist ||
    (tracks.length > 0 ? tracks[0].artist : track?.artist) ||
    'Artis';

  const albumTitle =
    albumEntity?.albumTitle ||
    albumEntity?.name ||
    (tracks.length > 0 ? tracks[0].album : track?.album) ||
    'Album';

  const coverImage =
    (isValidImageUrl(albumEntity?.imageUrl) ? albumEntity?.imageUrl : '') ||
    (tracks.length > 0 ? tracks[0].coverUrl : track?.coverUrl) ||
    '/covers/radiohead.jpg';

  const releaseYear =
    albumEntity?.year ||
    (tracks.length > 0 ? tracks[0].year : track?.year) ||
    new Date().getFullYear();

  const monthlyListeners = getMonthlyListeners(artistName, tracks.length);

  const formatDuration = (ms: number) => {
    if (!ms || ms <= 0) return '3:45';
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  const isCurrentTrackInView = tracks.some((t) => isSameTrack(t, track) || t.id === activeTrackId);
  const isStagePlaying = isPlaying && isCurrentTrackInView;

  const handleMasterPlayToggle = () => {
    if (isStagePlaying) {
      onTogglePlay();
    } else if (tracks.length > 0) {
      if (!isCurrentTrackInView) {
        onSelectTrack(tracks[0]);
      } else {
        onTogglePlay();
      }
    }
  };

  return (
    <div className="w-full h-full bg-[#111114] rounded-2xl border border-white/[0.08] flex flex-col overflow-y-auto overflow-x-hidden select-none relative custom-scrollbar pb-28 md:pb-24">
      {/* Friend Live Sync Panel ONLY when viewing Friend mode */}
      {isFriend && friendHeaderSlot && (
        <div className="border-b border-white/[0.07] bg-[#0D0D0F] pt-2 flex-shrink-0">
          {friendHeaderSlot}
        </div>
      )}

      {/* 1. Seamless Artist Photo-to-Obsidian Background Gradient Header */}
      {isArtistView ? (
        <div className="group relative w-full min-h-[200px] sm:min-h-[260px] flex flex-col justify-end p-4 sm:p-7 overflow-hidden flex-shrink-0 bg-[#141210]">
          <div className="absolute inset-0 z-0">
            <img
              src={coverImage}
              alt={artistName}
              width={900}
              height={320}
              fetchPriority="high"
              className="w-full h-full object-cover object-center opacity-80 kasatune-photo"
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111114] via-[#111114]/60 to-black/25" />
          </div>

          <div className="relative z-10 flex flex-col gap-1 max-w-3xl min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#CE7F20]">
              Artis
            </span>
            <h1 className="text-2xl sm:text-5xl font-bold text-[#F5EBDD] tracking-tight leading-tight break-words">
              {artistName}
            </h1>
            <p className="text-xs sm:text-sm text-[#D8CCC0]">
              {monthlyListeners} &middot; {tracks.length} Lagu
            </p>
          </div>
        </div>
      ) : isFavorites ? (
        <div className="w-full p-4 sm:p-7 flex flex-col justify-end relative overflow-hidden flex-shrink-0 bg-[#111114] kasatune-amber-bloom border-b border-white/[0.06]">
          <div className="flex flex-row items-center sm:items-end gap-4 sm:gap-5 z-10">
            <div className="group w-20 h-20 sm:w-32 sm:h-32 rounded-2xl overflow-hidden bg-[#0D0D0F] border border-white/[0.1] flex-shrink-0">
              <img
                src={
                  customPlaylist?.coverUrl ||
                  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80'
                }
                alt={customPlaylist?.name || 'Favorit'}
                width={128}
                height={128}
                className="w-full h-full object-cover kasatune-photo"
              />
            </div>

            <div className="flex flex-col gap-1 text-left min-w-0 flex-1">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-[#CE7F20]">
                Playlist Favorit
              </span>
              <h1 className="text-xl sm:text-4xl font-bold text-[#F5EBDD] tracking-tight leading-tight truncate">
                {customPlaylist?.name || 'Favorit Saya'}
              </h1>
              <p className="text-xs text-[#A69B8F] truncate">
                {customPlaylist?.description || 'Daftar lagu tersimpan'} &middot;{' '}
                <span className="text-[#F5EBDD]">{tracks.length} lagu</span>
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="w-full p-4 sm:p-7 flex flex-col justify-end relative overflow-hidden flex-shrink-0 bg-[#111114] kasatune-amber-bloom border-b border-white/[0.06]">
          {activeAlbum === 'friend' && friendStandbyInfo?.isStandby && (
            <div className="mb-3 px-3 py-2 rounded-xl bg-[#0D0D0F]/90 border border-white/[0.09] flex items-center gap-2 z-20">
              <span className="w-2 h-2 rounded-full bg-[#607938] flex-shrink-0" />
              <p className="text-xs text-[#F5EBDD] truncate">
                {friendStandbyInfo.friendName} sedang Standby (Menunggu lagu diputar)
              </p>
            </div>
          )}

          <div className="flex flex-row items-center sm:items-end gap-4 sm:gap-5 z-10">
            <div className="group w-20 h-20 sm:w-32 sm:h-32 rounded-2xl overflow-hidden bg-[#0D0D0F] border border-white/[0.1] flex-shrink-0">
              <img
                src={coverImage}
                alt={albumTitle}
                width={128}
                height={128}
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = 'none';
                }}
                className="w-full h-full object-cover kasatune-photo"
              />
            </div>

            <div className="flex flex-col gap-1 min-w-0 flex-1 text-left">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-[#607938]">
                {isFriend ? 'Live Sync' : 'Album'}
              </span>
              <h1 className="text-xl sm:text-4xl font-bold text-[#F5EBDD] tracking-tight leading-tight truncate">
                {albumTitle}
              </h1>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#A69B8F]">
                <span className="text-[#F5EBDD] font-medium truncate">{artistName}</span>
                <span>&middot;</span>
                <span>{releaseYear}</span>
                <span>&middot;</span>
                <span>{tracks.length} Lagu</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Action Bar */}
      <div className="px-4 sm:px-7 py-3.5 flex items-center gap-2.5 flex-shrink-0 bg-[#111114]">
        <button
          type="button"
          onClick={handleMasterPlayToggle}
          className="h-10 px-5 rounded-xl bg-[#CE7F20] hover:bg-[#E08E2B] text-[#060607] text-xs font-semibold flex items-center gap-2 flex-shrink-0 transition-colors"
          title={isStagePlaying ? 'Jeda Musik' : 'Putar Semua'}
        >
          {isStagePlaying ? (
            <Pause className="w-3.5 h-3.5 fill-current stroke-current" aria-hidden="true" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current stroke-current translate-x-0.5" aria-hidden="true" />
          )}
          <span>{isStagePlaying ? 'Jeda' : 'Putar'}</span>
        </button>

        {onToggleShuffle && (
          <button
            type="button"
            onClick={onToggleShuffle}
            className={`h-10 px-3.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors ${
              isShuffle
                ? 'bg-[#607938]/20 border-[#607938] text-[#F5EBDD]'
                : 'bg-[#17171B] border-white/[0.08] text-[#A69B8F] hover:text-[#F5EBDD]'
            }`}
            title={isShuffle ? 'Acak Aktif' : 'Acak Pemutaran'}
          >
            <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Acak</span>
          </button>
        )}

        {isArtistView && (
          <button
            type="button"
            onClick={() => setIsFollowing((v) => !v)}
            className={`h-10 px-3.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors ${
              isFollowing
                ? 'bg-[#607938]/20 border-[#607938] text-[#F5EBDD]'
                : 'bg-[#17171B] border-white/[0.08] text-[#F5EBDD] hover:border-white/20'
            }`}
          >
            {isFollowing && <Check className="w-3.5 h-3.5 text-[#607938]" aria-hidden="true" />}
            <span>{isFollowing ? 'Mengikuti' : 'Ikuti'}</span>
          </button>
        )}

        {isFavorites && onOpenEditModal && (
          <button
            type="button"
            onClick={onOpenEditModal}
            className="h-10 px-3.5 rounded-xl bg-[#17171B] border border-white/[0.08] hover:border-[#CE7F20]/40 text-[#F5EBDD] flex items-center gap-1.5 text-xs font-medium transition-colors"
            title="Edit rincian playlist"
          >
            <Pencil className="w-3.5 h-3.5 text-[#CE7F20]" aria-hidden="true" />
            <span>Edit</span>
          </button>
        )}
      </div>

      {/* 3. Tracklist */}
      <div className="px-2.5 sm:px-7 pb-6 pt-1 flex-1 flex flex-col bg-[#111114]">
        <div className="flex items-center justify-between px-2 pb-2 mb-1 border-b border-white/[0.06]">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A69B8F]">
            {isArtistView ? 'Populer' : 'Daftar Lagu'}
          </h2>
          {tracks.length > 0 && (
            <span className="text-[11px] font-mono tabular-nums text-[#847A70]">
              {tracks.length} lagu
            </span>
          )}
        </div>

        {isFavorites && tracks.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-12 text-center text-[#A69B8F]">
            <Heart className="w-7 h-7 text-[#CE7F20] mb-3" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#F5EBDD] mb-1">Belum Ada Lagu Favorit</h3>
            <p className="text-xs text-[#847A70] max-w-xs">
              Ketuk ikon hati pada lagu apa saja untuk menyimpannya di sini.
            </p>
          </div>
        ) : tracks.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-12 text-center text-[#847A70]">
            <p className="text-xs">Memuat daftar lagu...</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {tracks.map((t, index) => {
              const isActive = isSameTrack(t, track) || t.id === activeTrackId;
              const isLiked = isLikedTrack ? isLikedTrack(t.id) : false;
              const streamsFormatted = computeRealtimeStreams(t.title, t.artist, index, (t as any).rank);

              return (
                <div
                  key={t.id}
                  className={`group flex items-center gap-2 sm:gap-3.5 px-2 sm:px-3 py-2 rounded-xl text-sm transition-colors ${
                    isActive
                      ? 'bg-[#53341A]/35 text-[#F5EBDD]'
                      : 'hover:bg-white/[0.04] text-[#A69B8F]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isActive) {
                        onTogglePlay();
                      } else {
                        onSelectTrack(t);
                      }
                    }}
                    className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 text-left py-0.5"
                  >
                    <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                      {isActive ? (
                        isPlaying ? (
                          <Volume2 className="w-4 h-4 text-[#CE7F20]" aria-hidden="true" />
                        ) : (
                          <Play className="w-3.5 h-3.5 text-[#CE7F20] fill-current translate-x-0.5" aria-hidden="true" />
                        )
                      ) : (
                        <span className="text-xs font-mono tabular-nums text-[#847A70]">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                      )}
                    </div>

                    <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-[#17171B] border border-white/[0.07]">
                      <img
                        src={t.coverUrl}
                        alt={t.title}
                        width={40}
                        height={40}
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = 'none';
                        }}
                        className="w-full h-full object-cover block kasatune-photo"
                      />
                    </div>

                    <div className="flex flex-col min-w-0 flex-1">
                      <span
                        className={`truncate text-sm leading-tight ${
                          isActive ? 'text-[#CE7F20] font-semibold' : 'text-[#F5EBDD] font-medium'
                        }`}
                      >
                        {t.title}
                      </span>
                      <span className="text-xs text-[#A69B8F] truncate pt-0.5">
                        {t.artist}
                      </span>
                    </div>
                  </button>

                  <div className="hidden md:block text-[11px] font-mono tabular-nums text-[#847A70] truncate max-w-[110px]">
                    {streamsFormatted}
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    {onAddToQueue && (
                      <button
                        type="button"
                        onClick={() => onAddToQueue(t)}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-[#847A70] hover:text-[#F5EBDD] hover:bg-white/[0.06] transition-colors"
                        title="Tambah ke antrian"
                        aria-label={`Tambah ${t.title} ke antrian`}
                      >
                        <ListPlus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleLikeTrack?.(t)}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                        isLiked
                          ? 'text-[#CE7F20]'
                          : 'text-[#847A70] hover:text-[#F5EBDD] hover:bg-white/[0.06]'
                      }`}
                      title={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                      aria-label={isLiked ? `Hapus ${t.title} dari favorit` : `Simpan ${t.title} ke favorit`}
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#CE7F20]' : ''}`} aria-hidden="true" />
                    </button>

                    <span className="text-xs font-mono tabular-nums text-[#847A70] text-right min-w-[36px] pr-1">
                      {formatDuration(t.durationMs)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
