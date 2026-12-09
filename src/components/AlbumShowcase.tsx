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
} from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import type { AlbumColors } from '../hooks/useAlbumColor';
import type { AlbumFilterType } from './DiscordServerRail';
import { DEFAULT_FAVORITES_DESCRIPTION, type CustomPlaylistData } from '../hooks/useCustomPlaylist';
import type { UserPlaylist } from '../hooks/usePlaylists';
import { TrackMenu } from './TrackMenu';
import { FavoritesCover, PlaylistCover } from './PlaylistsHub';
import { CATALOG_ALBUMS, type PinnedServerItem } from './AddAlbumModal';
import {
  fetchArtistPortraitPhoto,
  isArtistPortraitUrl,
  isSameTrack,
  isValidImageUrl,
  searchLiveAlbums,
  type LiveAlbumItem,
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
  onEditPlaylist?: () => void;
  onDeletePlaylist?: (id: string) => void;
  /** Artist pages: open an album from the Discography shelf. */
  onOpenAlbum?: (album: LiveAlbumItem) => void;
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
  onEditPlaylist,
  onDeletePlaylist,
  onOpenAlbum,
}) => {
  const [isFollowing, setIsFollowing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isPlaylist = Boolean(playlist);

  useEffect(() => {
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
    albumEntity?.type !== 'album' &&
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
    'Artist';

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

  // Artist pages: their albums (Discography shelf)
  const [discography, setDiscography] = useState<LiveAlbumItem[]>([]);
  useEffect(() => {
    if (!isArtistView || !artistName) {
      setDiscography([]);
      return;
    }
    const controller = new AbortController();
    const wanted = artistName.trim().toLowerCase();
    searchLiveAlbums(artistName, 24, controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        const seen = new Set<string>();
        setDiscography(
          items
            .filter((a) => a.type === 'album' && a.artist.trim().toLowerCase() === wanted)
            .filter((a) => {
              const key = a.name.trim().toLowerCase();
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            })
            .sort((a, b) => (b.year || 0) - (a.year || 0))
            .slice(0, 12)
        );
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isArtistView, artistName]);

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

  const songCountLabel = `${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'}`;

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
                Saved Artists
              </h1>
              <p className="text-xs sm:text-sm text-[#8E8E93] mt-1">
                {pinnedServers.length} {pinnedServers.length === 1 ? 'artist' : 'artists'} in your library
              </p>
            </div>
            {onOpenAddArtist && (
              <button
                type="button"
                onClick={onOpenAddArtist}
                className="h-10 px-4 rounded-xl bg-[#FF5E2B] text-[#050507] text-xs font-semibold flex-shrink-0"
              >
                + Add artist
              </button>
            )}
          </div>

          {pinnedServers.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm font-medium text-[#FAFAFA]">No saved artists yet</p>
              <p className="text-xs text-[#8E8E93]">
                Add your favorite artists so you can jump back in anytime.
              </p>
              {onOpenAddArtist && (
                <button
                  type="button"
                  onClick={onOpenAddArtist}
                  className="h-10 px-5 rounded-xl bg-[#FF5E2B] text-[#050507] text-xs font-semibold"
                >
                  Find artists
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
                      <p className="text-sm font-semibold text-[#FAFAFA] group-hover:text-[#FF5E2B] leading-snug whitespace-normal break-words transition-colors duration-200 text-center">
                        {srv.name}
                      </p>
                      <p className="text-xs text-[#8E8E93] text-center">Artist</p>
                    </div>
                  </button>

                  {onTogglePinArtist && (
                    <button
                      type="button"
                      onClick={() => onTogglePinArtist(srv)}
                      className="k-press absolute top-1 right-1 w-8 h-8 rounded-full bg-black/70 backdrop-blur-md text-[#FAFAFA] hover:bg-[#FF5E2B] hover:text-[#050507] opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 focus-visible:opacity-100 focus-visible:scale-100 flex items-center justify-center"
                      title="Remove artist"
                      aria-label={`Remove ${srv.name}`}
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
          aria-label={`Artist profile: ${artistName}`}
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
              Artist
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-[1.02] break-words max-w-4xl">
              {artistName}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/85 pt-1">
              {tracks.length > 0 ? `${tracks.length} popular ${tracks.length === 1 ? 'song' : 'songs'}` : 'Loading songs…'}
            </p>
          </div>
        </section>
      )}

      <div
        className={`max-w-[1180px] mx-auto px-4 sm:px-8 pb-28 md:pb-28 space-y-5 sm:space-y-7 ${
          isArtistView ? 'pt-4 sm:pt-7' : 'pt-5 sm:pt-8'
        }`}
      >
        {/* Friend Live Sync Card ONLY when viewing Friend mode */}
        {isFriend && friendHeaderSlot && (
          <div className="pt-1">{friendHeaderSlot}</div>
        )}

        {/* 1. Collection header (playlist / favorites / album / live sync).
            Phones: large centered artwork, text below. Desktop: artwork beside text. */}
        {!isArtistView && (
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-7 pt-1 sm:pt-2">
            {isFriend && friendStandbyInfo?.isStandby && (
              <div className="px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.07] text-xs text-[#FAFAFA]">
                {friendStandbyInfo.friendName} is on standby
              </div>
            )}

            {(() => {
              const artCls =
                'w-[56vw] max-w-[224px] sm:w-40 sm:max-w-none aspect-square rounded-[20px] sm:rounded-2xl overflow-hidden mx-auto sm:mx-0 flex-shrink-0 shadow-[0_24px_48px_-22px_rgba(0,0,0,0.75)]';
              const editable = (isPlaylist && onEditPlaylist) || (isFavorites && onOpenEditModal);
              const art = isPlaylist && playlist ? (
                <PlaylistCover playlist={playlist} className="w-full h-full" />
              ) : isFavorites ? (
                <FavoritesCover coverUrl={customPlaylist?.coverUrl} className="w-full h-full" />
              ) : (
                <img
                  src={coverImage}
                  alt=""
                  width={224}
                  height={224}
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                  className="w-full h-full object-cover kasatune-photo bg-[#101015]"
                />
              );
              return editable ? (
                <button
                  type="button"
                  onClick={() => (isPlaylist ? onEditPlaylist?.() : onOpenEditModal?.())}
                  className={`group relative ${artCls}`}
                  aria-label="Change photo and name"
                  title="Change photo and name"
                >
                  {art}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200">
                    <Pencil className="w-6 h-6 text-white" aria-hidden="true" />
                  </span>
                </button>
              ) : (
                <div className={artCls}>{art}</div>
              );
            })()}

            <div className="flex flex-col gap-1 min-w-0 flex-1 text-left">
              <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.14em] text-[#FF5E2B]">
                {isPlaylist ? 'Playlist' : isFavorites ? 'Collection' : isFriend ? 'Live Sync' : 'Album'}
              </span>
              <h1 className="text-[26px] sm:text-4xl font-bold text-[#FAFAFA] tracking-tight leading-[1.1] break-words">
                {isPlaylist && playlist
                  ? playlist.name
                  : isFavorites
                    ? !customPlaylist?.name || customPlaylist.name === 'Lagu Favorit Saya'
                      ? 'Liked Songs'
                      : customPlaylist.name
                    : albumTitle}
              </h1>
              {isPlaylist && playlist?.description && (
                <p className="text-[13px] sm:text-sm text-[#8E8E93] leading-snug break-words">{playlist.description}</p>
              )}
              {isFavorites && customPlaylist?.description && customPlaylist.description !== 'Daftar lagu favorit pilihan saya di Kasatune.' && customPlaylist.description !== DEFAULT_FAVORITES_DESCRIPTION && (
                <p className="text-[13px] sm:text-sm text-[#8E8E93] leading-snug break-words">{customPlaylist.description}</p>
              )}
              <p className="text-xs sm:text-sm text-[#8E8E93] tabular-nums">
                {isPlaylist || isFavorites ? songCountLabel : `${artistName} · ${releaseYear} · ${songCountLabel}`}
              </p>
            </div>
          </div>
        )}

        {/* 2. Action row: secondary actions left, big play button right */}
        <div className="flex items-center gap-2 min-h-[56px]">
          {confirmDelete && isPlaylist && playlist && onDeletePlaylist ? (
            <div className="k-page-in flex items-center gap-2 flex-1 min-w-0">
              <span className="text-[13px] text-[#FAFAFA] mr-1 truncate">Delete this playlist?</span>
              <button
                type="button"
                onClick={() => onDeletePlaylist(playlist.id)}
                className="k-press h-10 px-4 rounded-full bg-[#E5484D] hover:bg-[#F2555A] text-white text-[13px] font-semibold flex-shrink-0"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="k-press h-10 px-4 rounded-full border border-white/[0.08] text-[13px] font-medium text-[#8E8E93] hover:text-[#FAFAFA] flex-shrink-0"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 flex-1 min-w-0">
              {isArtistView && (
                <button
                  type="button"
                  onClick={() => setIsFollowing((v) => !v)}
                  className={`k-press h-9 px-4 mr-1 rounded-full border text-[13px] font-medium ${
                    isFollowing ? 'border-[#FF5E2B]/60 text-[#FF5E2B]' : 'border-white/[0.08] text-[#FAFAFA] hover:border-white/25'
                  }`}
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
              )}

              {onToggleShuffle && (
                <button
                  type="button"
                  onClick={onToggleShuffle}
                  aria-pressed={isShuffle}
                  className={`k-press k-icon-btn w-11 h-11 rounded-full flex items-center justify-center ${
                    isShuffle ? 'text-[#FF5E2B]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
                  }`}
                  title="Shuffle"
                  aria-label="Shuffle"
                >
                  <Shuffle className="w-5 h-5" aria-hidden="true" />
                </button>
              )}

              {((isPlaylist && onEditPlaylist) || (isFavorites && onOpenEditModal)) && (
                <button
                  type="button"
                  onClick={() => (isPlaylist ? onEditPlaylist?.() : onOpenEditModal?.())}
                  className="k-press k-icon-btn w-11 h-11 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA]"
                  title="Edit"
                  aria-label="Edit name and photo"
                >
                  <Pencil className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
              )}

              {isPlaylist && playlist && onDeletePlaylist && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="k-press k-icon-btn w-11 h-11 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-[#E5484D]"
                  title="Delete playlist"
                  aria-label={`Delete playlist ${playlist.name}`}
                >
                  <Trash2 className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleMasterPlayToggle}
            disabled={tracks.length === 0}
            className="k-press w-14 h-14 rounded-full bg-[#FF5E2B] hover:bg-[#FF7A4F] hover:shadow-[0_12px_28px_-10px_rgba(255,94,43,0.9)] text-[#050507] flex items-center justify-center flex-shrink-0 disabled:opacity-40"
            title={isStagePlaying ? 'Pause' : 'Play'}
            aria-label={isStagePlaying ? 'Pause' : 'Play all'}
          >
            {isStagePlaying ? (
              <Pause className="w-5 h-5 fill-current stroke-current" aria-hidden="true" />
            ) : (
              <Play className="w-5 h-5 fill-current stroke-current translate-x-[1px]" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* 3. Borderless Track Table */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between border-b border-white/[0.06] pb-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8E8E93]">
              {isArtistView ? 'Popular' : 'Tracks'}
            </h2>
            {tracks.length > 0 && (
              <span className="text-xs font-mono tabular-nums text-[#8E8E93]">
                {songCountLabel}
              </span>
            )}
          </div>

          {isPlaylist && tracks.length === 0 ? (
            <div className="py-16 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#FAFAFA]">This playlist is empty</p>
              <p className="text-xs text-[#8E8E93]">
                Tap <span className="font-semibold text-[#FAFAFA]">⋯</span> on any song, then choose Add to playlist.
              </p>
            </div>
          ) : isFavorites && tracks.length === 0 ? (
            <div className="py-16 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#FAFAFA]">No liked songs yet</p>
              <p className="text-xs text-[#8E8E93]">
                Tap the heart on any song to save it here.
              </p>
            </div>
          ) : tracks.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#8E8E93]">
              Loading tracks...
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
                      aria-label={`${isActive && isPlaying ? 'Pause' : 'Play'} ${t.title}`}
                    >
                      {isActive && isPlaying ? (
                        <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
                          {[0, 1, 2].map((b) => (
                            <span key={b} className="kasatune-eq-bar w-[3px] h-full rounded-full bg-[#FF5E2B]" style={{ animationDelay: `${b * 0.18}s` }} />
                          ))}
                        </span>
                      ) : (
                        <>
                          <span className={`k-row-index absolute text-[13px] tabular-nums ${isActive ? 'text-[#FF5E2B] font-semibold' : 'text-[#8E8E93]'}`}>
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
                        <p className={`text-sm font-medium leading-snug break-words ${isActive ? 'text-[#FF5E2B]' : 'text-[#FAFAFA]'}`}>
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
                        className={`k-press k-icon-btn w-9 h-9 rounded-full items-center justify-center ${
                          isLiked ? 'flex text-[#FF5E2B]' : 'hidden sm:flex k-reveal text-[#8E8E93] hover:text-[#FAFAFA]'
                        }`}
                        aria-label={isLiked ? `Remove ${t.title} from Liked Songs` : `Save ${t.title} to Liked Songs`}
                        aria-pressed={isLiked}
                      >
                        <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#FF5E2B]' : ''}`} aria-hidden="true" />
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

        {isArtistView && discography.length > 0 && (
          <section className="space-y-3 pt-2" aria-labelledby="discography-title">
            <div className="flex items-baseline justify-between border-b border-white/[0.06] pb-2.5">
              <h2 id="discography-title" className="text-xs font-semibold uppercase tracking-wider text-[#8E8E93]">
                Discography
              </h2>
              <span className="text-xs tabular-nums text-[#8E8E93]">
                {discography.length} {discography.length === 1 ? 'release' : 'releases'}
              </span>
            </div>
            <div className="flex gap-3 sm:gap-4 overflow-x-auto k-shelf -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {discography.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onOpenAlbum?.(a)}
                  className="k-card k-press flex-shrink-0 w-[140px] sm:w-auto text-left rounded-2xl p-2.5 sm:p-3 hover:bg-white/[0.05] transition-colors"
                >
                  <span className="block aspect-square rounded-xl overflow-hidden bg-[#101015]">
                    <img src={a.imageUrl} alt="" loading="lazy" className="k-card-art w-full h-full object-cover" />
                  </span>
                  <span className="block mt-3 text-sm font-semibold text-[#FAFAFA] truncate">{a.name}</span>
                  <span className="block text-xs text-[#8E8E93] mt-0.5 tabular-nums">
                    {a.year ? `${a.year} · ` : ''}Album
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
