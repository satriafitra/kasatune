/**
 * HomeFeed Component (Editorial Dark Minimalist Unified Canvas)
 * - Borderless single-canvas flow merging directly into #050507 + textured orange ambient bloom
 * - Typographic hierarchy (#FAFAFA primary, #8E8E93 metadata) with drastically reduced icons
 * - Dominant square/portrait rounded album artwork with clean below-image captions (zero truncated pills)
 * - Real listening duration telemetry (R-17 honest stats) + optional Saved Artists strip
 */

import React from 'react';
import { Play, Pause, Heart, ListPlus, AlertCircle } from 'lucide-react';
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
  listenedSeconds?: number;
  artistListeningSec?: Record<string, number>;
  pinnedServers?: PinnedServerItem[];
  onSelectArtist?: (artist: PinnedServerItem) => void;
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

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatListenedHeadline(
  totalSeconds: number,
  monthName: string
): { main: string; value: string; suffix: string } {
  const safeSec = Math.max(0, Math.floor(totalSeconds));
  if (safeSec === 0) {
    return {
      main: 'Mulai putar lagu untuk mencatat durasi dengar di ',
      value: monthName,
      suffix: '.',
    };
  }
  if (safeSec < 60) {
    return {
      main: 'Kamu telah mendengarkan ',
      value: `${safeSec} detik`,
      suffix: ` di bulan ${monthName}.`,
    };
  }
  const mins = Math.floor(safeSec / 60);
  return {
    main: 'Kamu telah mendengarkan ',
    value: `${mins.toLocaleString('id-ID')} menit`,
    suffix: ` di bulan ${monthName}.`,
  };
}

export const HomeFeed: React.FC<HomeFeedProps> = ({
  data,
  isLoading,
  errorMessage = null,
  listenedSeconds = 0,
  artistListeningSec = {},
  pinnedServers = [],
  onSelectArtist,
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
  const monthName = MONTHS_ID[now.getMonth()];
  const prevMonthName = MONTHS_ID[(now.getMonth() + 11) % 12];
  const nextMonthName = MONTHS_ID[(now.getMonth() + 1) % 12];

  const topGlobal = data?.topGlobal || [];
  const gtaTrending = data?.gtaTrending || [];
  const recommendations = data?.recommendations || [];

  const spotlightCards = (gtaTrending.length >= 3 ? gtaTrending : topGlobal).slice(0, 3);
  const headlineParts = formatListenedHeadline(listenedSeconds, monthName);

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

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden select-none custom-scrollbar">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-8 pt-6 sm:pt-10 pb-36 md:pb-28 space-y-12">
        {/* 1. Borderless Editorial Hero Header */}
        <header className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="text-[#8E8E93]/70">{prevMonthName.slice(0, 3)}</span>
              <span className="text-[#FAFAFA] border-b border-[#FF6B35] pb-0.5">
                {monthName.slice(0, 3)} {year}
              </span>
              <span className="text-[#8E8E93]/70">{nextMonthName.slice(0, 3)}</span>
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="text-xs font-medium text-[#8E8E93] hover:text-[#FAFAFA] transition-colors disabled:opacity-50"
            >
              {isLoading ? 'Memuat...' : 'Segarkan'}
            </button>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-medium text-[#8E8E93] tracking-tight leading-[1.18] max-w-3xl">
            {headlineParts.main}
            <span className="font-bold text-[#FAFAFA]">{headlineParts.value}</span>
            {headlineParts.suffix}
          </h1>
        </header>

        {/* Optional Seamless Saved Artists Shelf */}
        {(pinnedServers.length > 0 || onOpenAddArtist) && (
          <section aria-label="Artis Tersimpan" className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-base font-semibold text-[#FAFAFA] tracking-tight">
                Koleksi Artis
              </h2>
              {onOpenAddArtist && (
                <button
                  type="button"
                  onClick={onOpenAddArtist}
                  className="text-xs font-medium text-[#FF6B35] hover:text-[#FF7A30] transition-colors"
                >
                  + Tambah artis
                </button>
              )}
            </div>

            {pinnedServers.length > 0 && (
              <div className="flex items-start gap-5 overflow-x-auto pb-2">
                {pinnedServers.map((srv) => (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => onSelectArtist?.(srv)}
                    className="group flex flex-col items-center gap-2 w-[78px] flex-shrink-0 text-center"
                  >
                    <div className="w-[72px] h-[72px] rounded-full overflow-hidden bg-[#111116] border border-white/[0.06] flex items-center justify-center">
                      {isValidImageUrl(srv.imageUrl) ? (
                        <img
                          src={srv.imageUrl}
                          alt={srv.name}
                          width={72}
                          height={72}
                          className="w-full h-full object-cover kasatune-photo"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <span className="text-sm font-semibold text-[#8E8E93] uppercase">
                          {srv.name.slice(0, 2)}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-medium text-[#FAFAFA] group-hover:text-[#FF6B35] truncate w-full transition-colors">
                      {srv.name}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 2. Loading / Error / Content */}
        {isLoading && !data ? (
          <div className="space-y-10" aria-busy="true" aria-label="Memuat tangga lagu">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="space-y-3">
                  <div className="aspect-square rounded-2xl bg-white/[0.04]" />
                  <div className="h-4 w-2/3 rounded bg-white/[0.04]" />
                </div>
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
              className="h-9 px-4 rounded-xl bg-[#FF6B35] text-[#050507] text-xs font-semibold flex-shrink-0 w-fit"
            >
              Coba Lagi
            </button>
          </div>
        ) : (
          <>
            {/* Section: Sorotan 2026 (Dominant Square Covers, Clean Captions Below) */}
            {spotlightCards.length > 0 && (
              <section className="space-y-5">
                <h2 className="text-lg sm:text-xl font-semibold text-[#FAFAFA] tracking-tight">
                  Sorotan {year}
                </h2>

                <div className="flex gap-5 overflow-x-auto pb-2 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-3 sm:gap-7 snap-x snap-mandatory">
                  {spotlightCards.map((t, idx) => {
                    const isActive = isSameTrack(t, activeTrack);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          handlePlayItem(t, gtaTrending.length > 0 ? gtaTrending : topGlobal)
                        }
                        className="group text-left flex-shrink-0 w-[68vw] max-w-[270px] sm:w-auto sm:max-w-none snap-start space-y-3"
                      >
                        <div className="relative aspect-square rounded-2xl overflow-hidden bg-[#101015]">
                          <img
                            src={t.coverUrl}
                            alt={`${t.title} - ${t.artist}`}
                            width={360}
                            height={360}
                            fetchPriority={idx === 0 ? 'high' : 'auto'}
                            className="w-full h-full object-cover kasatune-photo"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors" />
                          <span
                            className={`absolute bottom-3 right-3 w-10 h-10 rounded-full bg-[#FF6B35] text-[#050507] flex items-center justify-center transition-opacity duration-200 ${
                              isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            {isActive && isPlaying ? (
                              <Pause className="w-4 h-4 fill-current stroke-current" aria-hidden="true" />
                            ) : (
                              <Play className="w-4 h-4 fill-current stroke-current translate-x-0.5" aria-hidden="true" />
                            )}
                          </span>
                        </div>

                        <div className="space-y-0.5 px-0.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <p
                              className={`text-sm font-semibold leading-snug line-clamp-1 ${
                                isActive ? 'text-[#FF6B35]' : 'text-[#FAFAFA]'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')} &nbsp;{t.title}
                            </p>
                            <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] flex-shrink-0">
                              {getArtistTimeLabel(t)}
                            </span>
                          </div>
                          <p className="text-xs text-[#8E8E93] truncate">{t.artist}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Section: Rekomendasi Untuk Kamu (Dominant Square Album Art Grid, Zero Cramped Pills) */}
            {recommendations.length > 0 && (
              <section className="space-y-5">
                <h2 className="text-lg sm:text-xl font-semibold text-[#FAFAFA] tracking-tight">
                  Rekomendasi Untuk Kamu
                </h2>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5">
                  {recommendations.slice(0, 6).map((t) => {
                    const isActive = isSameTrack(t, activeTrack);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handlePlayItem(t, recommendations)}
                        className="group text-left space-y-2.5"
                      >
                        <div className="relative aspect-square rounded-2xl overflow-hidden bg-[#101015]">
                          <img
                            src={t.coverUrl}
                            alt={t.title}
                            width={220}
                            height={220}
                            className="w-full h-full object-cover kasatune-photo"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors" />
                          <span
                            className={`absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-[#FF6B35] text-[#050507] flex items-center justify-center transition-opacity duration-200 ${
                              isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            {isActive && isPlaying ? (
                              <Pause className="w-3.5 h-3.5 fill-current stroke-current" aria-hidden="true" />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-current stroke-current translate-x-0.5" aria-hidden="true" />
                            )}
                          </span>
                        </div>

                        <div className="space-y-0.5 min-w-0">
                          <p
                            className={`text-xs sm:text-[13px] font-semibold leading-snug line-clamp-2 ${
                              isActive ? 'text-[#FF6B35]' : 'text-[#FAFAFA]'
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="text-[11px] text-[#8E8E93] truncate">{t.artist}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Section: Top Songs {year} (Clean Borderless Editorial Track Table) */}
            {topGlobal.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-white/[0.06] pb-3">
                  <h2 className="text-lg sm:text-xl font-semibold text-[#FAFAFA] tracking-tight">
                    Top Songs {year}
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-[#8E8E93]">
                    {topGlobal.length} lagu
                  </span>
                </div>

                <div className="divide-y divide-white/[0.04]">
                  {topGlobal.map((t, index) => {
                    const isActive = isSameTrack(t, activeTrack);
                    const isLiked = isLikedTrack ? isLikedTrack(t.id) : false;

                    return (
                      <div
                        key={t.id}
                        className={`group flex items-center gap-3 sm:gap-4 px-2 py-2.5 rounded-xl transition-colors ${
                          isActive ? 'bg-white/[0.05]' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handlePlayItem(t, topGlobal)}
                          className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 text-left"
                        >
                          <span
                            className={`w-6 text-xs font-mono tabular-nums flex-shrink-0 ${
                              isActive ? 'text-[#FF6B35] font-semibold' : 'text-[#8E8E93]'
                            }`}
                          >
                            {String(index + 1).padStart(2, '0')}
                          </span>

                          <div className="w-11 h-11 rounded-xl overflow-hidden flex-shrink-0 bg-[#101015]">
                            <img
                              src={t.coverUrl}
                              alt={t.title}
                              width={44}
                              height={44}
                              className="w-full h-full object-cover kasatune-photo"
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                              }}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-sm font-medium truncate ${
                                isActive ? 'text-[#FF6B35]' : 'text-[#FAFAFA]'
                              }`}
                            >
                              {t.title}
                            </p>
                            <p className="text-xs text-[#8E8E93] truncate mt-0.5">
                              {t.artist}
                            </p>
                          </div>
                        </button>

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
                            title={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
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
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};
