/**
 * AlbumShowcase Component (Unified Borderless Editorial Canvas)
 * Displays:
 * - Artists Directory Hub (when activeAlbum === 'artists')
 * - Artist Discography Stage with seamless full-bleed cover gradient fade
 * - Favorites Playlist Stage
 * - Friend Live Sync Stage
 */

import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  Heart,
  Pencil,
  Shuffle,
  ListPlus,
  X,
} from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import type { AlbumColors } from '../hooks/useAlbumColor';
import type { AlbumFilterType } from './DiscordServerRail';
import type { CustomPlaylistData } from '../hooks/useCustomPlaylist';
import { CATALOG_ALBUMS, type PinnedServerItem } from './AddAlbumModal';
import {
  computeRealtimeStreams,
  fetchArtistPortraitPhoto,
  getMonthlyListeners,
  isArtistPortraitUrl,
  isSameTrack,
  isValidImageUrl,
} from '../api/liveSearch';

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
  pinnedServers?: PinnedServerItem[];
  onSelectArtist?: (artist: PinnedServerItem) => void;
  onTogglePinArtist?: (artist: PinnedServerItem) => void;
  onOpenAddArtist?: () => void;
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
  pinnedServers = [],
  onSelectArtist,
  onTogglePinArtist,
  onOpenAddArtist,
}) => {
  const [isFollowing, setIsFollowing] = useState(false);

  const isArtistsHub = activeAlbum === 'artists';
  const isFavorites = activeAlbum === 'favorites';
  const isFriend = activeAlbum === 'friend';

  const isArtistView =
    !isArtistsHub &&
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

  // Resolve genuine artist portrait photo (avoiding album cover artwork in the Artist Detail hero)
  const [resolvedArtistPhoto, setResolvedArtistPhoto] = useState<string | null>(null);

  useEffect(() => {
    if (!isArtistView) {
      setResolvedArtistPhoto(null);
      return;
    }

    // 1. If entity already carries a genuine artist portrait, use immediately
    if (isArtistPortraitUrl(albumEntity?.imageUrl)) {
      setResolvedArtistPhoto(albumEntity!.imageUrl);
      return;
    }

    // 2. Match built-in catalog artist portraits (upgrades legacy saved /covers/... paths instantly)
    const lowerName = artistName.trim().toLowerCase();
    const catalogMatch = CATALOG_ALBUMS.find(
      (c) =>
        isArtistPortraitUrl(c.imageUrl) &&
        (c.id === activeAlbum ||
          c.artist.toLowerCase() === lowerName ||
          c.name.toLowerCase() === lowerName)
    );
    if (catalogMatch) {
      setResolvedArtistPhoto(catalogMatch.imageUrl);
      return;
    }

    // 3. Dynamically resolve real high-res artist photo via Deezer artist endpoint
    let active = true;
    const controller = new AbortController();
    setResolvedArtistPhoto(null);
    fetchArtistPortraitPhoto(artistName, controller.signal).then((portrait) => {
      if (active && portrait) {
        setResolvedArtistPhoto(portrait);
      }
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isArtistView, artistName, activeAlbum, albumEntity?.imageUrl]);

  const artistHeroImage = resolvedArtistPhoto || (isArtistPortraitUrl(albumEntity?.imageUrl) ? albumEntity!.imageUrl : coverImage);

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

  if (isArtistsHub) {
    return (
      <div className="w-full h-full overflow-y-auto overflow-x-hidden select-none custom-scrollbar">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-8 pt-6 sm:pt-10 pb-36 md:pb-28 space-y-8">
          <div className="flex items-end justify-between gap-4 border-b border-white/[0.06] pb-5">
            <div>
              <h1 className="text-2xl sm:text-4xl font-bold text-[#FAFAFA] tracking-tight">
                Artis Tersimpan
              </h1>
              <p className="text-xs sm:text-sm text-[#8E8E93] mt-1">
                {pinnedServers.length} artis di perpustakaan akunmu
              </p>
            </div>
            {onOpenAddArtist && (
              <button
                type="button"
                onClick={onOpenAddArtist}
                className="h-10 px-4 rounded-xl bg-[#FF6B35] text-[#050507] text-xs font-semibold flex-shrink-0"
              >
                + Tambah Artis
              </button>
            )}
          </div>

          {pinnedServers.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm font-medium text-[#FAFAFA]">Belum ada artis tersimpan</p>
              <p className="text-xs text-[#8E8E93]">
                Tambahkan artis favoritmu agar mudah dibuka kembali kapan saja.
              </p>
              {onOpenAddArtist && (
                <button
                  type="button"
                  onClick={onOpenAddArtist}
                  className="h-10 px-5 rounded-xl bg-[#FF6B35] text-[#050507] text-xs font-semibold"
                >
                  Cari Artis
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
              {pinnedServers.map((srv) => (
                <div key={srv.id} className="group relative space-y-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectArtist?.(srv)}
                    className="w-full text-left space-y-2.5"
                  >
                    <div className="aspect-square rounded-2xl overflow-hidden bg-[#101015]">
                      {isValidImageUrl(srv.imageUrl) ? (
                        <img
                          src={srv.imageUrl}
                          alt={srv.name}
                          width={220}
                          height={220}
                          className="w-full h-full object-cover kasatune-photo"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-lg font-semibold text-[#8E8E93]">
                          {srv.name.slice(0, 2)}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#FAFAFA] group-hover:text-[#FF6B35] leading-snug whitespace-normal break-words transition-colors">
                        {srv.name}
                      </p>
                      <p className="text-xs text-[#8E8E93]">Artis</p>
                    </div>
                  </button>

                  {onTogglePinArtist && (
                    <button
                      type="button"
                      onClick={() => onTogglePinArtist(srv)}
                      className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/70 text-[#FAFAFA] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 flex items-center justify-center transition-opacity"
                      title="Hapus artis"
                      aria-label={`Hapus ${srv.name}`}
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden select-none custom-scrollbar">
      {/* 1. Full-Bleed Editorial Artist Hero Banner (Compact cinematic proportion, zero card wrapper, zero muddy gradients) */}
      {isArtistView && (
        <section
          aria-label={`Profil artis ${artistName}`}
          className="kasatune-on-photo relative w-full h-[230px] sm:h-[265px] lg:h-[305px] flex flex-col justify-end overflow-hidden bg-[#09090C] border-b border-white/[0.08]"
        >
          <img
            src={artistHeroImage}
            alt={artistName}
            width={1440}
            height={360}
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-[50%_25%]"
            onError={(e) => {
              (e.currentTarget as HTMLElement).style.display = 'none';
            }}
          />

          {/* Clean uniform subtle dark veil for crisp contrast without muddy/colorful gradients */}
          <div
            className="pointer-events-none absolute inset-0 bg-black/45"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-[1180px] mx-auto px-4 sm:px-8 pt-10 pb-6 sm:pb-8 flex flex-col gap-1.5 min-w-0 drop-shadow-[0_2px_14px_rgba(0,0,0,0.45)]">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] text-white/80">
              Artis
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-[1.02] break-words max-w-4xl">
              {artistName}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/85 pt-1">
              {monthlyListeners} &middot; {tracks.length} lagu
            </p>
          </div>
        </section>
      )}

      <div
        className={`max-w-[1180px] mx-auto px-4 sm:px-8 pb-36 md:pb-28 space-y-6 sm:space-y-7 ${
          isArtistView ? 'pt-6 sm:pt-7' : 'pt-4 sm:pt-8'
        }`}
      >
        {/* Friend Live Sync Card ONLY when viewing Friend mode */}
        {isFriend && friendHeaderSlot && (
          <div className="pt-1">{friendHeaderSlot}</div>
        )}

        {/* 1b. Non-Artist Stage Header (Favorites / Album / Live Sync) */}
        {!isArtistView && (isFavorites ? (
          <div className="flex flex-row items-center sm:items-end gap-5 sm:gap-7 pt-2">
            <div className="group w-24 h-24 sm:w-36 sm:h-36 rounded-2xl overflow-hidden bg-[#101015] flex-shrink-0">
              <img
                src={
                  customPlaylist?.coverUrl ||
                  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80'
                }
                alt={customPlaylist?.name || 'Favorit'}
                width={144}
                height={144}
                className="w-full h-full object-cover kasatune-photo"
              />
            </div>

            <div className="flex flex-col gap-1 text-left min-w-0 flex-1">
              <span className="text-xs font-medium text-[#FF6B35]">Koleksi</span>
              <h1 className="text-2xl sm:text-4xl font-bold text-[#FAFAFA] tracking-tight leading-tight break-words">
                {customPlaylist?.name || 'Favorit Saya'}
              </h1>
              <p className="text-xs sm:text-sm text-[#8E8E93] break-words">
                {customPlaylist?.description || 'Daftar lagu favorit'} &middot; {tracks.length} lagu
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-row items-center sm:items-end gap-5 sm:gap-7 pt-2">
            {activeAlbum === 'friend' && friendStandbyInfo?.isStandby && (
              <div className="mb-3 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.07] text-xs text-[#FAFAFA]">
                {friendStandbyInfo.friendName} sedang standby
              </div>
            )}

            <div className="group w-24 h-24 sm:w-36 sm:h-36 rounded-2xl overflow-hidden bg-[#101015] flex-shrink-0">
              <img
                src={coverImage}
                alt={albumTitle}
                width={144}
                height={144}
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = 'none';
                }}
                className="w-full h-full object-cover kasatune-photo"
              />
            </div>

            <div className="flex flex-col gap-1 min-w-0 flex-1 text-left">
              <span className="text-xs font-medium text-[#FF6B35]">
                {isFriend ? 'Live Sync' : 'Album'}
              </span>
              <h1 className="text-2xl sm:text-4xl font-bold text-[#FAFAFA] tracking-tight leading-tight break-words">
                {albumTitle}
              </h1>
              <p className="text-xs sm:text-sm text-[#8E8E93] break-words">
                {artistName} &middot; {releaseYear} &middot; {tracks.length} lagu
              </p>
            </div>
          </div>
        ))}

        {/* 2. Clean Action Row */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleMasterPlayToggle}
            className="h-10 px-5 rounded-full bg-[#FF6B35] hover:bg-[#FF7A30] text-[#050507] text-xs font-semibold flex items-center gap-2 transition-colors"
            title={isStagePlaying ? 'Jeda' : 'Putar semua'}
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
              className={`h-10 px-4 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                isShuffle
                  ? 'border-[#FF6B35]/60 text-[#FF6B35] bg-[#FF6B35]/10'
                  : 'border-white/[0.08] text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Acak</span>
            </button>
          )}

          {isArtistView && (
            <button
              type="button"
              onClick={() => setIsFollowing((v) => !v)}
              className={`h-10 px-4 rounded-full border text-xs font-medium transition-colors ${
                isFollowing
                  ? 'border-[#FF6B35]/60 text-[#FF6B35]'
                  : 'border-white/[0.08] text-[#FAFAFA] hover:border-white/25'
              }`}
            >
              {isFollowing ? 'Mengikuti' : 'Ikuti'}
            </button>
          )}

          {isFavorites && onOpenEditModal && (
            <button
              type="button"
              onClick={onOpenEditModal}
              className="h-10 px-4 rounded-full border border-white/[0.08] text-[#FAFAFA] hover:border-white/25 flex items-center gap-1.5 text-xs font-medium transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit</span>
            </button>
          )}
        </div>

        {/* 3. Borderless Track Table */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between border-b border-white/[0.06] pb-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8E8E93]">
              {isArtistView ? 'Populer' : 'Daftar Lagu'}
            </h2>
            {tracks.length > 0 && (
              <span className="text-xs font-mono tabular-nums text-[#8E8E93]">
                {tracks.length} lagu
              </span>
            )}
          </div>

          {isFavorites && tracks.length === 0 ? (
            <div className="py-16 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#FAFAFA]">Belum Ada Lagu Favorit</p>
              <p className="text-xs text-[#8E8E93]">
                Ketuk ikon hati pada lagu mana saja untuk menyimpannya.
              </p>
            </div>
          ) : tracks.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#8E8E93]">
              Memuat daftar lagu...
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
                    className={`group flex items-center gap-3 sm:gap-4 px-2 py-2.5 rounded-xl transition-colors ${
                      isActive ? 'bg-white/[0.05]' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => (isActive ? onTogglePlay() : onSelectTrack(t))}
                      className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`w-6 text-xs font-mono tabular-nums flex-shrink-0 ${
                          isActive ? 'text-[#FF6B35] font-semibold' : 'text-[#8E8E93]'
                        }`}
                      >
                        {String(index + 1).padStart(2, '0')}
                      </span>

                      <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 bg-[#101015]">
                        <img
                          src={t.coverUrl}
                          alt={t.title}
                          width={40}
                          height={40}
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                          className="w-full h-full object-cover kasatune-photo"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium leading-snug whitespace-normal break-words ${
                            isActive ? 'text-[#FF6B35]' : 'text-[#FAFAFA]'
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-xs text-[#8E8E93] leading-snug whitespace-normal break-words mt-0.5">
                          {t.artist}
                        </p>
                      </div>
                    </button>

                    <span className="hidden md:block text-xs font-mono tabular-nums text-[#8E8E93]">
                      {streamsFormatted}
                    </span>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      {onAddToQueue && (
                        <button
                          type="button"
                          onClick={() => onAddToQueue(t)}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                          title="Tambah ke antrian"
                          aria-label={`Tambah ${t.title} ke antrian`}
                        >
                          <ListPlus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onToggleLikeTrack?.(t)}
                        className={`w-9 h-9 rounded-lg flex items-center justify-center transition-opacity ${
                          isLiked
                            ? 'text-[#FF6B35] opacity-100'
                            : 'text-[#8E8E93] hover:text-[#FAFAFA] md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100'
                        }`}
                        aria-label="Favorit"
                      >
                        <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#FF6B35]' : ''}`} aria-hidden="true" />
                      </button>

                      <span className="text-xs font-mono tabular-nums text-[#8E8E93] min-w-[38px] text-right pr-1">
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
    </div>
  );
};
