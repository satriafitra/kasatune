/**
 * HomeFeed: the Beranda page (greeting, saved artists, spotlight, recommendations, top songs).
 */

import React from 'react';
import { Play, Pause, Heart, ListPlus, AlertCircle, Plus, RotateCw } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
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
  onAddToQueue?: (track: BackendRadioheadTrack) => void;
}

function getTimeGreeting(hour: number): string {
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 19) return 'Selamat sore';
  return 'Selamat malam';
}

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
  onAddToQueue,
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
    if (sec >= 60) return `${Math.floor(sec / 60)} mnt didengar`;
    if (sec > 0) return `${sec} dtk didengar`;
    return formatDuration(track.durationMs);
  };

  const handlePlayItem = (track: BackendRadioheadTrack, list: BackendRadioheadTrack[]) => {
    if (isSameTrack(track, activeTrack)) {
      onTogglePlay();
    } else {
      onSelectTrack(track, list);
    }
  };

  const dateLabel = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });

  const playGlyph = (active: boolean, size = 'w-4 h-4') =>
    active && isPlaying ? (
      <Pause className={`${size} fill-current stroke-current`} aria-hidden="true" />
    ) : (
      <Play className={`${size} fill-current stroke-current translate-x-[1px]`} aria-hidden="true" />
    );

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden select-none custom-scrollbar">
      <div className="k-page-in max-w-[1160px] mx-auto px-4 sm:px-8 pt-6 sm:pt-10 pb-36 md:pb-32 space-y-12">
        {/* Header: greeting as the page title, no marketing copy */}
        <header className="flex items-end justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs font-medium text-[#8E8E93] capitalize">{dateLabel}</p>
            <h1 className="text-[28px] sm:text-[40px] font-bold text-[#FAFAFA] tracking-[-0.03em] leading-[1.05]">
              {greetingText}
            </h1>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="k-press k-icon-btn h-9 px-3.5 rounded-full border border-white/[0.08] text-xs font-medium text-[#8E8E93] hover:text-[#FAFAFA] flex items-center gap-1.5 flex-shrink-0 disabled:opacity-50"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isLoading ? 'Memuat' : 'Segarkan'}</span>
          </button>
        </header>

        {/* Saved artists */}
        {(pinnedServers.length > 0 || onOpenAddArtist) && (
          <section aria-label="Artis tersimpan" className="space-y-5">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-lg sm:text-xl font-semibold text-[#FAFAFA] tracking-tight">Koleksi Artis</h2>
              {onOpenAddArtist && (
                <button
                  type="button"
                  onClick={onOpenAddArtist}
                  className="k-press k-link-underline text-[13px] font-medium text-[#FF6B35] hover:text-[#FF8352] flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Tambah artis
                </button>
              )}
            </div>

            {pinnedServers.length > 0 ? (
              <div className="flex items-start gap-4 sm:gap-6 overflow-x-auto -mx-1 px-1 pt-1 pb-3 custom-scrollbar">
                {pinnedServers.map((srv) => (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => onSelectArtist?.(srv)}
                    className="k-avatar group flex flex-col items-center gap-3 w-[116px] sm:w-[132px] flex-shrink-0 text-center"
                  >
                    <div className="k-avatar-frame w-[100px] h-[100px] sm:w-[120px] sm:h-[120px] rounded-full overflow-hidden bg-[#111116] flex items-center justify-center">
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
                    <span className="text-[13px] font-medium text-[#FAFAFA] leading-snug break-words w-full transition-colors duration-200 group-hover:text-[#FF6B35]">
                      {srv.name}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#8E8E93]">Simpan artis favoritmu supaya selalu ada di sini.</p>
            )}
          </section>
        )}

        {isLoading && !data ? (
          <div className="space-y-12" aria-busy="true" aria-label="Memuat tangga lagu">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="aspect-[4/5] rounded-[22px] k-skeleton" />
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
              <AlertCircle className="w-4 h-4 text-[#FF6B35] flex-shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-[#FAFAFA]">Gagal memuat tangga lagu</p>
                <p className="text-xs text-[#8E8E93] mt-0.5">{errorMessage}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              className="k-press h-9 px-4 rounded-full bg-[#FF6B35] hover:bg-[#FF8352] text-[#050507] text-xs font-semibold flex-shrink-0 w-fit"
            >
              Coba lagi
            </button>
          </div>
        ) : (
          <>
            {/* Spotlight: three portrait cards */}
            {spotlightCards.length > 0 && (
              <section className="space-y-5">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="text-lg sm:text-xl font-semibold text-[#FAFAFA] tracking-tight">Sorotan {year}</h2>
                </div>

                <div className="flex gap-4 overflow-x-auto -mx-4 px-4 pb-2 snap-x snap-mandatory sm:mx-0 sm:px-0 sm:overflow-visible sm:grid sm:grid-cols-3 sm:gap-6">
                  {spotlightCards.map((t, idx) => {
                    const isActive = isSameTrack(t, activeTrack);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handlePlayItem(t, gtaTrending.length > 0 ? gtaTrending : topGlobal)}
                        className="k-card group relative flex-shrink-0 w-[72vw] max-w-[280px] sm:w-auto sm:max-w-none snap-start text-left"
                        aria-label={`${isActive && isPlaying ? 'Jeda' : 'Putar'} ${t.title} oleh ${t.artist}`}
                      >
                        <div className="k-card-art kasatune-on-photo relative w-full aspect-[4/5] rounded-[22px] overflow-hidden bg-[#101015]">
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
                          <span className="absolute top-4 left-4 text-[11px] font-semibold tabular-nums tracking-[0.12em] text-white/85 px-2 py-1 rounded-full bg-black/35 backdrop-blur-md">
                            {String(idx + 1).padStart(2, '0')}
                          </span>

                          <div className="absolute bottom-0 inset-x-0 p-5 flex items-end justify-between gap-3">
                            <div className="min-w-0">
                              <p className={`font-semibold text-[17px] leading-snug break-words ${isActive ? 'text-[#FF8352]' : 'text-white'}`}>
                                {t.title}
                              </p>
                              <p className="text-[13px] text-white/70 leading-snug break-words mt-0.5">
                                {t.artist} · {getArtistTimeLabel(t)}
                              </p>
                            </div>
                            <span
                              data-active={isActive}
                              className="k-card-play w-11 h-11 rounded-full bg-[#FF6B35] text-[#050507] flex items-center justify-center flex-shrink-0 shadow-[0_10px_24px_-8px_rgba(255,107,53,0.8)]"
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

            {/* Recommendations grid */}
            {recommendations.length > 0 && (
              <section className="space-y-5">
                <h2 className="text-lg sm:text-xl font-semibold text-[#FAFAFA] tracking-tight">Rekomendasi untuk kamu</h2>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-5 gap-y-7">
                  {recommendations.slice(0, 5).map((t) => {
                    const isActive = isSameTrack(t, activeTrack);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handlePlayItem(t, recommendations)}
                        className="k-card group text-left flex flex-col gap-3"
                        aria-label={`${isActive && isPlaying ? 'Jeda' : 'Putar'} ${t.title} oleh ${t.artist}`}
                      >
                        <div className="k-card-art relative aspect-square w-full rounded-2xl overflow-hidden bg-[#101015]">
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
                            className="k-card-play absolute bottom-3 right-3 w-10 h-10 rounded-full bg-[#FF6B35] text-[#050507] flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(0,0,0,0.7)]"
                          >
                            {playGlyph(isActive, 'w-3.5 h-3.5')}
                          </span>
                        </div>

                        <div className="space-y-0.5 min-w-0 w-full">
                          <p className={`text-sm font-semibold leading-snug break-words ${isActive ? 'text-[#FF6B35]' : 'text-[#FAFAFA]'}`}>
                            {t.title}
                          </p>
                          <p className="text-xs text-[#8E8E93] leading-snug break-words">{t.artist}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Top songs table */}
            {topGlobal.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-baseline justify-between pb-2">
                  <h2 className="text-lg sm:text-xl font-semibold text-[#FAFAFA] tracking-tight">Top Songs {year}</h2>
                  <span className="text-xs tabular-nums text-[#8E8E93]">{topGlobal.length} lagu</span>
                </div>

                <ol className="space-y-0.5">
                  {topGlobal.map((t, index) => {
                    const isActive = isSameTrack(t, activeTrack);
                    const isLiked = isLikedTrack ? isLikedTrack(t.id) : false;

                    return (
                      <li
                        key={t.id}
                        className={`k-row group flex items-center gap-3 sm:gap-4 pl-2 pr-1 py-2 rounded-xl ${isActive ? 'bg-white/[0.05]' : ''}`}
                        onDoubleClick={() => handlePlayItem(t, topGlobal)}
                      >
                        <button
                          type="button"
                          onClick={() => handlePlayItem(t, topGlobal)}
                          className="relative w-7 h-7 flex items-center justify-center flex-shrink-0"
                          aria-label={`${isActive && isPlaying ? 'Jeda' : 'Putar'} ${t.title}`}
                        >
                          {isActive && isPlaying ? (
                            <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
                              {[0, 1, 2].map((b) => (
                                <span
                                  key={b}
                                  className="kasatune-eq-bar w-[3px] h-full rounded-full bg-[#FF6B35]"
                                  style={{ animationDelay: `${b * 0.18}s` }}
                                />
                              ))}
                            </span>
                          ) : (
                            <>
                              <span
                                className={`k-row-index absolute text-[13px] tabular-nums ${isActive ? 'text-[#FF6B35] font-semibold' : 'text-[#8E8E93]'}`}
                              >
                                {index + 1}
                              </span>
                              <span className="k-row-play absolute text-[#FAFAFA]">
                                <Play className="w-3.5 h-3.5 fill-current stroke-current" aria-hidden="true" />
                              </span>
                            </>
                          )}
                        </button>

                        <div className="w-11 h-11 rounded-lg overflow-hidden flex-shrink-0 bg-[#101015]">
                          <img
                            src={t.coverUrl}
                            alt=""
                            width={44}
                            height={44}
                            loading="lazy"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                            }}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => handlePlayItem(t, topGlobal)}
                            className={`text-sm font-medium leading-snug break-words block max-w-full text-left ${isActive ? 'text-[#FF6B35]' : 'text-[#FAFAFA]'}`}
                          >
                            {t.title}
                          </button>
                          {onSelectArtistByName ? (
                            <button
                              type="button"
                              onClick={() => onSelectArtistByName(t.artist, t)}
                              className="k-link-underline text-xs text-[#8E8E93] hover:text-[#FAFAFA] leading-snug break-words mt-0.5 max-w-full text-left"
                              title={`Buka halaman ${t.artist}`}
                            >
                              {t.artist}
                            </button>
                          ) : (
                            <p className="text-xs text-[#8E8E93] leading-snug break-words mt-0.5">{t.artist}</p>
                          )}
                        </div>

                        <div className="k-row-actions flex items-center gap-0.5 flex-shrink-0">
                          {onAddToQueue && (
                            <button
                              type="button"
                              onClick={() => onAddToQueue(t)}
                              className="k-reveal k-press k-icon-btn w-9 h-9 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA]"
                              title="Tambah ke antrian"
                              aria-label={`Tambah ${t.title} ke antrian`}
                            >
                              <ListPlus className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleLikeTrack?.(t)}
                            className={`k-press k-icon-btn w-9 h-9 rounded-full flex items-center justify-center ${
                              isLiked ? 'text-[#FF6B35]' : 'k-reveal text-[#8E8E93] hover:text-[#FAFAFA]'
                            }`}
                            title={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                            aria-label={isLiked ? `Hapus ${t.title} dari favorit` : `Simpan ${t.title} ke favorit`}
                            aria-pressed={isLiked}
                          >
                            <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#FF6B35]' : ''}`} aria-hidden="true" />
                          </button>
                          <span className="text-xs tabular-nums text-[#8E8E93] min-w-[40px] text-right pr-2">
                            {formatDuration(t.durationMs)}
                          </span>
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
