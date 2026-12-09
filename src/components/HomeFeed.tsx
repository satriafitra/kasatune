/**
 * HomeFeed: the Beranda page (greeting, saved artists, your playlists,
 * spotlight, recommendations, top songs).
 * Phones get horizontal shelves; tablets/desktop get grids.
 */

import React from 'react';
import { Play, Pause, Heart, AlertCircle, Plus, RotateCw, ChevronRight } from 'lucide-react';
import { TrackMenu } from './TrackMenu';
import { PlaylistCover, FavoritesCover } from './PlaylistsHub';
import type { BackendRadioheadTrack } from '../api/backend';
import type { UserPlaylist } from '../hooks/usePlaylists';
import { isSameTrack, isValidImageUrl } from '../api/liveSearch';
import type { PinnedServerItem } from './AddAlbumModal';

export interface HomeDiscoveryData {
  year: number;
  topGlobal: BackendRadioheadTrack[];
  gtaTrending: BackendRadioheadTrack[];
  recommendations: BackendRadioheadTrack[];
  fetchedAt: number;
}

interface HomeFeedProps {
  data: HomeDiscoveryData | null;
  isLoading: boolean;
  errorMessage?: string | null;
  userName?: string;
  listenedSeconds?: number;
  artistListeningSec?: Record<string, number>;
  pinnedServers?: PinnedServerItem[];
  onSelectArtist?: (artist: PinnedServerItem) => void;
  onSelectArtistByName?: (artistName: string, track: BackendRadioheadTrack) => void;
  onOpenAddArtist?: () => void;
  activeTrack: BackendRadioheadTrack | null;
  isPlaying: boolean;
  onSelectTrack: (track: BackendRadioheadTrack, sourceList: BackendRadioheadTrack[]) => void;
  onTogglePlay: () => void;
  onRefresh: () => void;
  isLikedTrack?: (trackId: string) => boolean;
  onToggleLikeTrack?: (track: BackendRadioheadTrack) => void;
  // Your playlists shelf
  playlists?: UserPlaylist[];
  likedCount?: number;
  favoritesName?: string;
  favoritesCoverUrl?: string;
  onOpenFavorites?: () => void;
  onOpenPlaylist?: (id: string) => void;
  onOpenPlaylists?: () => void;
  onCreatePlaylist?: () => void;
}

function getTimeGreeting(hour: number): string {
  if (hour >= 4 && hour < 11) return 'Good morning';
  if (hour >= 11 && hour < 15) return 'Good afternoon';
  if (hour >= 15 && hour < 19) return 'Good evening';
  return 'Good evening';
}

/** Section heading with an optional trailing action. */
const SectionHead: React.FC<{ title: string; action?: React.ReactNode }> = ({ title, action }) => (
  <div className="flex items-center justify-between gap-4">
    <h2 className="text-[19px] sm:text-xl font-bold sm:font-semibold text-[#FAFAFA] tracking-tight">{title}</h2>
    {action}
  </div>
);

const SHELF = 'flex items-start overflow-x-auto k-shelf snap-x snap-proximity scroll-px-4 -mx-4 px-4 sm:-mx-3 sm:px-3 sm:scroll-px-3 custom-scrollbar';

export const HomeFeed: React.FC<HomeFeedProps> = ({
  data,
  isLoading,
  errorMessage = null,
  userName,
  artistListeningSec = {},
  pinnedServers = [],
  onSelectArtist,
  onSelectArtistByName,
  onOpenAddArtist,
  activeTrack,
  isPlaying,
  onSelectTrack,
  onTogglePlay,
  onRefresh,
  isLikedTrack,
  onToggleLikeTrack,
  playlists = [],
  likedCount = 0,
  favoritesName = 'Liked Songs',
  favoritesCoverUrl,
  onOpenFavorites,
  onOpenPlaylist,
  onOpenPlaylists,
  onCreatePlaylist,
}) => {
  const now = new Date();
  const year = data?.year || now.getFullYear();
  const firstName = userName?.trim().split(/\s+/)[0] || '';
  const greetingText = `${getTimeGreeting(now.getHours())}${firstName ? `, ${firstName}` : ''}`;

  const topGlobal = data?.topGlobal || [];
  const gtaTrending = data?.gtaTrending || [];
  const recommendations = data?.recommendations || [];

  const spotlightCards = (gtaTrending.length >= 3 ? gtaTrending : topGlobal).slice(0, 3);

  const formatDuration = (ms: number) => {
    if (!ms || ms <= 0) return '3:30';
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  const getArtistTimeLabel = (track: BackendRadioheadTrack) => {
    const key = track.artist.trim().toLowerCase();
    const sec = artistListeningSec[key] || 0;
    if (sec >= 60) return `${Math.floor(sec / 60)} min listened`;
    if (sec > 0) return `${sec} sec listened`;
    return formatDuration(track.durationMs);
  };

  const handlePlayItem = (track: BackendRadioheadTrack, list: BackendRadioheadTrack[]) => {
    if (isSameTrack(track, activeTrack)) {
      onTogglePlay();
    } else {
      onSelectTrack(track, list);
    }
  };

  const dateLabel = now.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });

  const playGlyph = (active: boolean, size = 'w-4 h-4') =>
    active && isPlaying ? (
      <Pause className={`${size} fill-current stroke-current`} aria-hidden="true" />
    ) : (
      <Play className={`${size} fill-current stroke-current translate-x-[1px]`} aria-hidden="true" />
    );

  const showPlaylistShelf = Boolean(onOpenFavorites || onOpenPlaylist || onCreatePlaylist);

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden select-none custom-scrollbar">
      <div className="k-page-in max-w-[1160px] mx-auto px-4 sm:px-8 pt-5 sm:pt-10 pb-28 md:pb-32 space-y-9 sm:space-y-12">
        {/* Header: greeting as the page title */}
        <header className="flex items-end justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-[#8E8E93] capitalize">{dateLabel}</p>
            <h1 className="text-[26px] sm:text-[40px] font-bold text-[#FAFAFA] tracking-[-0.03em] leading-[1.1] break-words">
              {greetingText}
            </h1>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Refresh home"
            title="Refresh"
            className="k-press k-icon-btn w-10 h-10 sm:w-auto sm:h-9 sm:px-3.5 rounded-full border border-white/[0.08] text-xs font-medium text-[#8E8E93] hover:text-[#FAFAFA] flex items-center justify-center gap-1.5 flex-shrink-0 disabled:opacity-50"
          >
            <RotateCw className={`w-4 h-4 sm:w-3.5 sm:h-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">{isLoading ? 'Loading' : 'Refresh'}</span>
          </button>
        </header>

        {/* Saved artists */}
        {(pinnedServers.length > 0 || onOpenAddArtist) && (
          <section aria-label="Featured artists" className="space-y-3 sm:space-y-4">
            <SectionHead
              title="Featured Artists"
              action={
                onOpenAddArtist && pinnedServers.length > 0 ? (
                  <button
                    type="button"
                    onClick={onOpenAddArtist}
                    className="k-press k-link-underline h-9 text-[13px] font-medium text-[#FF5E2B] hover:text-[#FF7A4F] flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add
                  </button>
                ) : null
              }
            />

            <div
              // top/bottom padding gives the hover ring + lift room so overflow-x never clips it
              className={`${SHELF} gap-3 sm:gap-6 -mt-2 pt-2 pb-3 sm:-mt-3 sm:pt-3 sm:pb-5`}
            >
              {pinnedServers.map((srv) => (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => onSelectArtist?.(srv)}
                  className="k-avatar group snap-start flex flex-col items-center gap-2.5 sm:gap-3 w-[96px] sm:w-[132px] flex-shrink-0 text-center"
                >
                  <div className="k-avatar-frame w-[88px] h-[88px] sm:w-[120px] sm:h-[120px] rounded-full overflow-hidden bg-[#111116] flex items-center justify-center">
                    {isValidImageUrl(srv.imageUrl) ? (
                      <img
                        src={srv.imageUrl}
                        alt=""
                        width={120}
                        height={120}
                        loading="lazy"
                        className="w-full h-full object-cover kasatune-photo"
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <span className="text-lg font-semibold text-[#8E8E93] uppercase">{srv.name.slice(0, 2)}</span>
                    )}
                  </div>
                  <span className="text-[13px] font-medium text-[#FAFAFA] leading-snug line-clamp-2 w-full transition-colors duration-200 group-hover:text-[#FF5E2B]">
                    {srv.name}
                  </span>
                </button>
              ))}
              {onOpenAddArtist && (
                <button
                  type="button"
                  onClick={onOpenAddArtist}
                  className="k-avatar group snap-start flex flex-col items-center gap-2.5 sm:gap-3 w-[96px] sm:w-[132px] flex-shrink-0 text-center"
                >
                  <div className="k-avatar-frame w-[88px] h-[88px] sm:w-[120px] sm:h-[120px] rounded-full border border-dashed border-[var(--k-track)] flex items-center justify-center text-[#8E8E93] group-hover:text-[#FAFAFA]">
                    <Plus className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <span className="text-[13px] font-medium text-[#8E8E93] leading-snug w-full">
                    {pinnedServers.length > 0 ? 'Add artist' : 'Save your first artist'}
                  </span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Your playlists */}
        {showPlaylistShelf && (
          <section aria-label="Your playlists" className="space-y-3 sm:space-y-4">
            <SectionHead
              title="Your Playlists"
              action={
                onOpenPlaylists && playlists.length > 0 ? (
                  <button
                    type="button"
                    onClick={onOpenPlaylists}
                    className="k-press h-9 text-[13px] font-medium text-[#8E8E93] hover:text-[#FAFAFA] flex items-center gap-0.5"
                  >
                    See all
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : null
              }
            />

            <div className={`${SHELF} gap-3 sm:gap-5 -mt-2 pt-2 pb-3 sm:-mt-3 sm:pt-3 sm:pb-5`}>
              {onOpenFavorites && (
                <button type="button" onClick={onOpenFavorites} className="k-card group snap-start w-[136px] sm:w-[168px] flex-shrink-0 text-left">
                  <FavoritesCover coverUrl={favoritesCoverUrl} className="k-card-art aspect-square w-full rounded-xl sm:rounded-2xl" />
                  <span className="block mt-2.5 text-[14px] font-semibold text-[#FAFAFA] truncate">{favoritesName}</span>
                  <span className="block text-[12px] text-[#8E8E93] mt-0.5">{likedCount} {likedCount === 1 ? 'song' : 'songs'}</span>
                </button>
              )}
              {playlists.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenPlaylist?.(p.id)}
                  className="k-card group snap-start w-[136px] sm:w-[168px] flex-shrink-0 text-left"
                >
                  <PlaylistCover playlist={p} className="k-card-art aspect-square w-full rounded-xl sm:rounded-2xl" />
                  <span className="block mt-2.5 text-[14px] font-semibold text-[#FAFAFA] truncate">{p.name}</span>
                  <span className="block text-[12px] text-[#8E8E93] mt-0.5">{p.tracks.length} {p.tracks.length === 1 ? 'song' : 'songs'}</span>
                </button>
              ))}
              {onCreatePlaylist && (
                <button type="button" onClick={onCreatePlaylist} className="k-card group snap-start w-[136px] sm:w-[168px] flex-shrink-0 text-left">
                  <span className="k-card-art aspect-square w-full rounded-xl sm:rounded-2xl border border-dashed border-[var(--k-track)] flex items-center justify-center text-[#8E8E93] group-hover:text-[#FAFAFA] transition-colors">
                    <Plus className="w-7 h-7" aria-hidden="true" />
                  </span>
                  <span className="block mt-2.5 text-[14px] font-semibold text-[#FAFAFA]">Create playlist</span>
                  <span className="block text-[12px] text-[#8E8E93] mt-0.5">Name, photo &amp; songs</span>
                </button>
              )}
            </div>
          </section>
        )}

        {isLoading && !data ? (
          <div className="space-y-9 sm:space-y-12" aria-busy="true" aria-label="Loading charts">
            <div className="flex gap-3 overflow-hidden -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 sm:gap-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="w-[64vw] max-w-[260px] flex-shrink-0 sm:w-auto sm:max-w-none aspect-square sm:aspect-[4/5] rounded-[20px] k-skeleton" />
              ))}
            </div>
            <div className="space-y-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 rounded-xl k-skeleton" />
              ))}
            </div>
          </div>
        ) : errorMessage && !data ? (
          <div className="py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/[0.06]">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-[#FF5E2B] flex-shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-[#FAFAFA]">Couldn’t load the charts</p>
                <p className="text-xs text-[#8E8E93] mt-0.5">{errorMessage}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              className="k-press h-10 px-4 rounded-full bg-[#FF5E2B] hover:bg-[#FF7A4F] text-[#050507] text-xs font-semibold flex-shrink-0 w-fit"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {/* Spotlight: portrait cards (square on phones) */}
            {spotlightCards.length > 0 && (
              <section className="space-y-3 sm:space-y-5">
                <SectionHead title={`Spotlight ${year}`} />

                <div className="flex gap-3 overflow-x-auto k-shelf -mx-4 px-4 scroll-px-4 pb-1 snap-x snap-mandatory sm:mx-0 sm:px-0 sm:overflow-visible sm:grid sm:grid-cols-3 sm:gap-6">
                  {spotlightCards.map((t, idx) => {
                    const isActive = isSameTrack(t, activeTrack);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handlePlayItem(t, gtaTrending.length > 0 ? gtaTrending : topGlobal)}
                        className="k-card group relative flex-shrink-0 w-[64vw] max-w-[260px] sm:w-auto sm:max-w-none snap-start text-left"
                        aria-label={`${isActive && isPlaying ? 'Pause' : 'Play'} ${t.title} by ${t.artist}`}
                      >
                        <div className="k-card-art kasatune-on-photo relative w-full aspect-square sm:aspect-[4/5] rounded-[20px] sm:rounded-[22px] overflow-hidden bg-[#101015]">
                          <img
                            src={t.coverUrl}
                            alt=""
                            width={360}
                            height={450}
                            fetchPriority={idx === 0 ? 'high' : 'auto'}
                            className="w-full h-full object-cover kasatune-photo"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                              background:
                                'linear-gradient(to top, rgba(5,5,7,0.92) 0%, rgba(5,5,7,0.55) 30%, rgba(5,5,7,0) 58%)',
                            }}
                          />
                          <span className="absolute top-3 left-3 sm:top-4 sm:left-4 text-[11px] font-semibold tabular-nums tracking-[0.12em] text-white/85 px-2 py-1 rounded-full bg-black/35 backdrop-blur-md">
                            {String(idx + 1).padStart(2, '0')}
                          </span>

                          <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 flex items-end justify-between gap-3">
                            <div className="min-w-0">
                              <p className={`font-semibold text-[15px] sm:text-[17px] leading-snug line-clamp-2 ${isActive ? 'text-[#FF7A4F]' : 'text-white'}`}>
                                {t.title}
                              </p>
                              <p className="text-[12px] sm:text-[13px] text-white/70 leading-snug truncate mt-0.5">
                                {t.artist} · {getArtistTimeLabel(t)}
                              </p>
                            </div>
                            <span
                              data-active={isActive}
                              className="k-card-play w-11 h-11 rounded-full bg-[#FF5E2B] text-[#050507] flex items-center justify-center flex-shrink-0 shadow-[0_10px_24px_-8px_rgba(255,94,43,0.8)]"
                            >
                              {playGlyph(isActive)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Recommendations: shelf on phones, grid from tablet up */}
            {recommendations.length > 0 && (
              <section className="space-y-3 sm:space-y-5">
                <SectionHead title="Recommended for you" />

                <div className="flex gap-3 overflow-x-auto k-shelf -mx-4 px-4 scroll-px-4 pb-1 snap-x snap-proximity sm:mx-0 sm:px-0 sm:overflow-visible sm:grid sm:grid-cols-3 lg:grid-cols-5 sm:gap-x-5 sm:gap-y-7">
                  {recommendations.slice(0, 6).map((t, idx) => {
                    const isActive = isSameTrack(t, activeTrack);
                    return (
                      <div
                        key={t.id}
                        className={`k-card group relative snap-start w-[40vw] max-w-[168px] flex-shrink-0 sm:w-auto sm:max-w-none ${idx === 5 ? 'lg:hidden' : ''}`}
                      >
                        <button
                          type="button"
                          onClick={() => handlePlayItem(t, recommendations)}
                          className="w-full text-left flex flex-col gap-2.5 sm:gap-3"
                          aria-label={`${isActive && isPlaying ? 'Pause' : 'Play'} ${t.title} by ${t.artist}`}
                        >
                          <div className="k-card-art relative aspect-square w-full rounded-xl sm:rounded-2xl overflow-hidden bg-[#101015]">
                            <img
                              src={t.coverUrl}
                              alt=""
                              width={240}
                              height={240}
                              loading="lazy"
                              className="w-full h-full object-cover kasatune-photo"
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                              }}
                            />
                            <div aria-hidden="true" className="k-card-shade absolute inset-0 bg-gradient-to-t from-black/45 via-black/0 to-black/0" />
                            <span
                              data-active={isActive}
                              className="k-card-play absolute bottom-2.5 right-2.5 sm:bottom-3 sm:right-3 w-10 h-10 rounded-full bg-[#FF5E2B] text-[#050507] flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(0,0,0,0.7)]"
                            >
                              {playGlyph(isActive, 'w-3.5 h-3.5')}
                            </span>
                          </div>

                          <div className="space-y-0.5 min-w-0 w-full">
                            <p className={`text-[14px] sm:text-sm font-semibold leading-snug line-clamp-2 ${isActive ? 'text-[#FF5E2B]' : 'text-[#FAFAFA]'}`}>
                              {t.title}
                            </p>
                            <p className="text-xs text-[#8E8E93] leading-snug truncate">{t.artist}</p>
                          </div>
                        </button>
                        <div className="k-card-menu absolute top-2 right-2">
                          <TrackMenu track={t} size="sm" alwaysVisible />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Top songs */}
            {topGlobal.length > 0 && (
              <section className="space-y-2 sm:space-y-3">
                <SectionHead
                  title={`Top Songs ${year}`}
                  action={<span className="text-xs tabular-nums text-[#8E8E93]">{topGlobal.length} songs</span>}
                />

                <ol className="space-y-0.5 -mx-2 sm:mx-0">
                  {topGlobal.map((t, index) => {
                    const isActive = isSameTrack(t, activeTrack);
                    const isLiked = isLikedTrack ? isLikedTrack(t.id) : false;

                    return (
                      <li
                        key={t.id}
                        className={`k-row group flex items-center gap-3 sm:gap-4 pl-2 pr-0.5 sm:pr-1 py-1.5 sm:py-2 rounded-xl ${isActive ? 'bg-white/[0.05]' : ''}`}
                        onDoubleClick={() => handlePlayItem(t, topGlobal)}
                      >
                        <button
                          type="button"
                          onClick={() => handlePlayItem(t, topGlobal)}
                          className="relative w-5 sm:w-7 h-7 flex items-center justify-center flex-shrink-0"
                          aria-label={`${isActive && isPlaying ? 'Pause' : 'Play'} ${t.title}`}
                        >
                          {isActive && isPlaying ? (
                            <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
                              {[0, 1, 2].map((b) => (
                                <span
                                  key={b}
                                  className="kasatune-eq-bar w-[3px] h-full rounded-full bg-[#FF5E2B]"
                                  style={{ animationDelay: `${b * 0.18}s` }}
                                />
                              ))}
                            </span>
                          ) : (
                            <>
                              <span
                                className={`k-row-index absolute text-[13px] tabular-nums ${isActive ? 'text-[#FF5E2B] font-semibold' : 'text-[#8E8E93]'}`}
                              >
                                {index + 1}
                              </span>
                              <span className="k-row-play absolute text-[#FAFAFA]">
                                <Play className="w-3.5 h-3.5 fill-current stroke-current" aria-hidden="true" />
                              </span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handlePlayItem(t, topGlobal)}
                          tabIndex={-1}
                          aria-hidden="true"
                          className="w-12 h-12 sm:w-11 sm:h-11 rounded-lg overflow-hidden flex-shrink-0 bg-[#101015]"
                        >
                          <img
                            src={t.coverUrl}
                            alt=""
                            width={48}
                            height={48}
                            loading="lazy"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                            }}
                          />
                        </button>

                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => handlePlayItem(t, topGlobal)}
                            className={`text-[15px] sm:text-sm font-medium leading-snug line-clamp-2 sm:line-clamp-none sm:break-words block max-w-full text-left ${isActive ? 'text-[#FF5E2B]' : 'text-[#FAFAFA]'}`}
                          >
                            {t.title}
                          </button>
                          {onSelectArtistByName ? (
                            <button
                              type="button"
                              onClick={() => onSelectArtistByName(t.artist, t)}
                              className="k-link-underline text-[13px] sm:text-xs text-[#8E8E93] hover:text-[#FAFAFA] leading-snug truncate sm:whitespace-normal sm:break-words mt-0.5 max-w-full text-left block"
                              title={`Go to ${t.artist}`}
                            >
                              {t.artist}
                            </button>
                          ) : (
                            <p className="text-[13px] sm:text-xs text-[#8E8E93] leading-snug truncate mt-0.5">{t.artist}</p>
                          )}
                        </div>

                        <div className="k-row-actions flex items-center gap-0.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleLikeTrack?.(t)}
                            className={`k-press k-icon-btn w-9 h-9 rounded-full items-center justify-center ${
                              isLiked ? 'flex text-[#FF5E2B]' : 'hidden sm:flex k-reveal text-[#8E8E93] hover:text-[#FAFAFA]'
                            }`}
                            title={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                            aria-label={isLiked ? `Remove ${t.title} from Liked Songs` : `Save ${t.title} to Liked Songs`}
                            aria-pressed={isLiked}
                          >
                            <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#FF5E2B]' : ''}`} aria-hidden="true" />
                          </button>
                          <span className="hidden sm:inline text-xs tabular-nums text-[#8E8E93] min-w-[40px] text-right pr-1">
                            {formatDuration(t.durationMs)}
                          </span>
                          <TrackMenu track={t} />
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};
