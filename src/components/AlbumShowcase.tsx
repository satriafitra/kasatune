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
  X,
  Trash2,
  Check,
} from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import type { AlbumColors } from '../hooks/useAlbumColor';
import type { AlbumFilterType } from './DiscordServerRail';
import type { CustomPlaylistData } from '../hooks/useCustomPlaylist';
import type { UserPlaylist } from '../hooks/usePlaylists';
import { TrackMenu } from './TrackMenu';
import { PlaylistCover } from './PlaylistsHub';
import { CATALOG_ALBUMS, type PinnedServerItem } from './AddAlbumModal';
import {
  fetchArtistPortraitPhoto,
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
  playlist?: UserPlaylist | null;
  onRenamePlaylist?: (id: string, name: string) => void;
  onDeletePlaylist?: (id: string) => void;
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
  onToggleShuffle,
  isShuffle = false,
  pinnedServers = [],
  onSelectArtist,
  onTogglePinArtist,
  onOpenAddArtist,
  playlist = null,
  onRenamePlaylist,
  onDeletePlaylist,
}) => {
  const [isFollowing, setIsFollowing] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isPlaylist = Boolean(playlist);

  useEffect(() => {
    setIsRenaming(false);
    setConfirmDelete(false);
  }, [playlist?.id]);

  const isArtistsHub = activeAlbum === 'artists';
  const isFavorites = activeAlbum === 'favorites';
  const isFriend = activeAlbum === 'friend';

  const isArtistView =
    !isArtistsHub &&
    !isPlaylist &&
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
                <div key={srv.id} className="k-card group relative space-y-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectArtist?.(srv)}
                    className="w-full text-left space-y-2.5"
                  >
                    <div className="k-card-art aspect-square rounded-full overflow-hidden bg-[#101015]">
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
                      <p className="text-sm font-semibold text-[#FAFAFA] group-hover:text-[#FF6B35] leading-snug whitespace-normal break-words transition-colors duration-200 text-center">
                        {srv.name}
                      </p>
                      <p className="text-xs text-[#8E8E93] text-center">Artis</p>
                    </div>
                  </button>

                  {onTogglePinArtist && (
                    <button
                      type="button"
                      onClick={() => onTogglePinArtist(srv)}
                      className="k-press absolute top-1 right-1 w-8 h-8 rounded-full bg-black/70 backdrop-blur-md text-[#FAFAFA] hover:bg-[#FF6B35] hover:text-[#050507] opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 focus-visible:opacity-100 focus-visible:scale-100 flex items-center justify-center"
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
              {tracks.length > 0 ? `${tracks.length} lagu populer` : 'Memuat lagu…'}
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
        {/* 1a. User playlist header */}
        {isPlaylist && playlist && (
          <div className="flex flex-row items-center sm:items-end gap-5 sm:gap-7 pt-2">
            <PlaylistCover playlist={playlist} className="w-24 h-24 sm:w-36 sm:h-36 rounded-2xl flex-shrink-0 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.7)]" />
            <div className="flex flex-col gap-1 text-left min-w-0 flex-1">
              <span className="text-xs font-medium text-[#FF6B35]">Playlist</span>
              {isRenaming && onRenamePlaylist ? (
                <form
                  className="flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (renameDraft.trim()) onRenamePlaylist(playlist.id, renameDraft);
                    setIsRenaming(false);
                  }}
                >
                  <input
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Escape' && setIsRenaming(false)}
                    maxLength={80}
                    aria-label="Nama playlist"
                    className="min-w-0 flex-1 max-w-lg h-12 px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] focus:border-[#FF6B35] outline-none text-xl sm:text-3xl font-bold text-[#FAFAFA] tracking-tight"
                  />
                  <button
                    type="submit"
                    className="k-press w-11 h-11 rounded-full bg-[#FF6B35] text-[#050507] flex items-center justify-center flex-shrink-0"
                    aria-label="Simpan nama playlist"
                  >
                    <Check className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setRenameDraft(playlist.name);
                    setIsRenaming(true);
                  }}
                  className="group/title flex items-center gap-2.5 text-left min-w-0"
                  title="Ganti nama playlist"
                >
                  <h1 className="text-2xl sm:text-4xl font-bold text-[#FAFAFA] tracking-tight leading-tight break-words">
                    {playlist.name}
                  </h1>
                  <Pencil
                    className="w-4 h-4 text-[#8E8E93] opacity-0 -translate-x-1 group-hover/title:opacity-100 group-hover/title:translate-x-0 group-focus-visible/title:opacity-100 transition-all duration-200 flex-shrink-0"
                    aria-hidden="true"
                  />
                </button>
              )}
              <p className="text-xs sm:text-sm text-[#8E8E93] tabular-nums">{playlist.tracks.length} lagu</p>
            </div>
          </div>
        )}

        {!isArtistView && !isPlaylist && (isFavorites ? (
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
            className="k-press h-11 px-6 rounded-full bg-[#FF6B35] hover:bg-[#FF8352] hover:shadow-[0_10px_28px_-10px_rgba(255,107,53,0.9)] text-[#050507] text-[13px] font-semibold flex items-center gap-2"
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
              className={`k-press h-11 px-4 rounded-full border text-xs font-medium flex items-center gap-1.5 ${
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
              className={`k-press h-11 px-4 rounded-full border text-xs font-medium ${
                isFollowing
                  ? 'border-[#FF6B35]/60 text-[#FF6B35]'
                  : 'border-white/[0.08] text-[#FAFAFA] hover:border-white/25'
              }`}
            >
              {isFollowing ? 'Mengikuti' : 'Ikuti'}
            </button>
          )}

          {isPlaylist && playlist && onDeletePlaylist && (
            confirmDelete ? (
              <div className="k-page-in flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onDeletePlaylist(playlist.id)}
                  className="k-press h-11 px-4 rounded-full bg-[#E5484D] hover:bg-[#F2555A] text-white text-xs font-semibold"
                >
                  Hapus playlist
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="k-press h-11 px-4 rounded-full border border-white/[0.08] text-xs font-medium text-[#8E8E93] hover:text-[#FAFAFA]"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="k-press k-icon-btn w-11 h-11 rounded-full border border-white/[0.08] flex items-center justify-center text-[#8E8E93] hover:text-[#E5484D]"
                title="Hapus playlist"
                aria-label={`Hapus playlist ${playlist.name}`}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )
          )}

          {isFavorites && onOpenEditModal && (
            <button
              type="button"
              onClick={onOpenEditModal}
              className="k-press h-11 px-4 rounded-full border border-white/[0.08] text-[#FAFAFA] hover:border-white/25 flex items-center gap-1.5 text-xs font-medium"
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

          {isPlaylist && tracks.length === 0 ? (
            <div className="py-16 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#FAFAFA]">Playlist ini masih kosong</p>
              <p className="text-xs text-[#8E8E93]">
                Tekan <span className="font-semibold text-[#FAFAFA]">⋯</span> di lagu mana saja, lalu pilih Tambah ke playlist.
              </p>
            </div>
          ) : isFavorites && tracks.length === 0 ? (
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
            <ol className="space-y-0.5">
              {tracks.map((t, index) => {
                const isActive = isSameTrack(t, track) || t.id === activeTrackId;
                const isLiked = isLikedTrack ? isLikedTrack(t.id) : false;
                const play = () => (isActive ? onTogglePlay() : onSelectTrack(t));

                return (
                  <li
                    key={t.id}
                    className={`k-row group flex items-center gap-3 sm:gap-4 pl-2 pr-1 py-2 rounded-xl ${isActive ? 'bg-white/[0.05]' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={play}
                      className="relative w-7 h-7 flex items-center justify-center flex-shrink-0"
                      aria-label={`${isActive && isPlaying ? 'Jeda' : 'Putar'} ${t.title}`}
                    >
                      {isActive && isPlaying ? (
                        <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
                          {[0, 1, 2].map((b) => (
                            <span key={b} className="kasatune-eq-bar w-[3px] h-full rounded-full bg-[#FF6B35]" style={{ animationDelay: `${b * 0.18}s` }} />
                          ))}
                        </span>
                      ) : (
                        <>
                          <span className={`k-row-index absolute text-[13px] tabular-nums ${isActive ? 'text-[#FF6B35] font-semibold' : 'text-[#8E8E93]'}`}>
                            {index + 1}
                          </span>
                          <span className="k-row-play absolute text-[#FAFAFA]">
                            <Play className="w-3.5 h-3.5 fill-current stroke-current" aria-hidden="true" />
                          </span>
                        </>
                      )}
                    </button>

                    <button type="button" onClick={play} className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 text-left" tabIndex={-1}>
                      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-[#101015]">
                        <img
                          src={t.coverUrl}
                          alt=""
                          width={40}
                          height={40}
                          loading="lazy"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium leading-snug break-words ${isActive ? 'text-[#FF6B35]' : 'text-[#FAFAFA]'}`}>
                          {t.title}
                        </p>
                        <p className="text-xs text-[#8E8E93] leading-snug break-words mt-0.5">{t.artist}</p>
                      </div>
                    </button>

                    <span className="hidden lg:block w-[28%] max-w-[260px] truncate text-xs text-[#8E8E93]" title={t.album}>
                      {t.album}
                    </span>

                    <div className="k-row-actions flex items-center gap-0.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleLikeTrack?.(t)}
                        className={`k-press k-icon-btn w-9 h-9 rounded-full flex items-center justify-center ${
                          isLiked ? 'text-[#FF6B35]' : 'k-reveal text-[#8E8E93] hover:text-[#FAFAFA]'
                        }`}
                        aria-label={isLiked ? `Hapus ${t.title} dari favorit` : `Simpan ${t.title} ke favorit`}
                        aria-pressed={isLiked}
                      >
                        <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#FF6B35]' : ''}`} aria-hidden="true" />
                      </button>
                      <span className="hidden sm:inline text-xs tabular-nums text-[#8E8E93] min-w-[40px] text-right pr-1">{formatDuration(t.durationMs)}</span>
                      <TrackMenu track={t} playlistId={playlist?.id} />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
};
