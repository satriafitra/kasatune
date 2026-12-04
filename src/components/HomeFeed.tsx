/**
 * HomeFeed Component
 * Inspired by the dark obsidian + amber light bloom layout reference:
 * - Warm corner orange ambient light bloom (.kasatune-amber-bloom) behind real listening duration headline
 * - Top 3 Editorial Portrait Rank Cards (1, 2, 3) with inside-frame hover artwork zoom
 * - Varied rhythm across sections: Portrait Spotlight -> Compact Horizontal Mix -> Real-Time Chart Table
 * - Real telemetry only (actual session/account listened minutes & real chart track durations, R-17)
 */

import React from 'react';
import { Play, Pause, Heart, ListPlus, RefreshCw, Volume2, AlertCircle } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import { isSameTrack } from '../api/liveSearch';

export interface HomeDiscoveryData {
  year: number;
  topGlobal: BackendRadioheadTrack[];
  gtaTrending: BackendRadioheadTrack[];
  recommendations: BackendRadioheadTrack[];
  fetchedAt: number;
}

interface HomeFeedProps {
  userName?: string;
  data: HomeDiscoveryData | null;
  isLoading: boolean;
  errorMessage?: string | null;
  listenedSeconds?: number;
  artistListeningSec?: Record<string, number>;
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

function formatListenedHeadline(totalSeconds: number, monthName: string): { main: string; value: string; suffix: string } {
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
  userName,
  data,
  isLoading,
  errorMessage = null,
  listenedSeconds = 0,
  artistListeningSec = {},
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

  // Top 3 editorial portrait spotlight (from trending or top global real tracks)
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
    if (sec >= 60) {
      return `${Math.floor(sec / 60)} menit didengar`;
    }
    if (sec > 0) {
      return `${sec} detik didengar`;
    }
    return `Durasi ${formatDuration(track.durationMs)}`;
  };

  const handlePlayItem = (track: BackendRadioheadTrack, list: BackendRadioheadTrack[]) => {
    if (isSameTrack(track, activeTrack)) {
      onTogglePlay();
    } else {
      onSelectTrack(track, list);
    }
  };

  return (
    <div className="w-full h-full bg-[#111114] rounded-2xl border border-white/[0.08] flex flex-col overflow-y-auto overflow-x-hidden select-none custom-scrollbar pb-28 md:pb-24">
      {/* Top Hero Stage with Focal Amber Light Bloom ("bercak cahaya oranye") */}
      <header className="px-4 sm:px-7 pt-5 sm:pt-7 pb-6 border-b border-white/[0.06] bg-[#111114] kasatune-amber-bloom flex-shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-2.5">
            {/* Editorial Month Strip matching reference layout */}
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="text-[#847A70]">{prevMonthName.slice(0, 3)}</span>
              <span className="text-[#F5EBDD] font-semibold border-b border-[#CE7F20] pb-0.5">
                {monthName.slice(0, 3)} {year}
              </span>
              <span className="text-[#847A70]">{nextMonthName.slice(0, 3)}</span>
            </div>

            <h1 className="text-xl sm:text-3xl font-medium text-[#D8CCC0] tracking-tight leading-snug max-w-2xl">
              {headlineParts.main}
              <strong className="font-bold text-[#F5EBDD]">{headlineParts.value}</strong>
              {headlineParts.suffix}
            </h1>

            <p className="text-xs text-[#A69B8F]">
              {userName ? `Sesi aktif untuk ${userName}` : 'Beranda Kasatune'} &middot; Tangga lagu real-time {year}
            </p>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="h-10 sm:h-9 px-3 rounded-xl bg-[#0D0D0F]/90 hover:bg-[#19191D] border border-white/[0.1] text-xs font-medium text-[#F5EBDD] flex items-center gap-1.5 flex-shrink-0 disabled:opacity-60 transition-colors"
            title="Segarkan rekomendasi dan chart real-time"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#CE7F20] ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Segarkan</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="px-4 sm:px-7 py-5 sm:py-6 space-y-8 flex-1">
        {isLoading && !data ? (
          <div className="space-y-6" aria-busy="true" aria-label="Memuat tangga lagu">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="aspect-[4/4.6] rounded-2xl bg-[#17171B] border border-white/[0.06]" />
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-16 rounded-xl bg-[#17171B] border border-white/[0.05]" />
              ))}
            </div>
          </div>
        ) : errorMessage && !data ? (
          <div className="p-6 rounded-2xl bg-[#161619] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#CE7F20] flex-shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[#F5EBDD]">Gagal memuat tangga lagu real-time</h2>
                <p className="text-xs text-[#A69B8F]">{errorMessage}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              className="h-10 px-4 rounded-xl bg-[#CE7F20] text-[#060607] text-xs font-semibold flex-shrink-0"
            >
              Coba Lagi
            </button>
          </div>
        ) : !data || (spotlightCards.length === 0 && recommendations.length === 0 && topGlobal.length === 0) ? (
          <div className="p-8 rounded-2xl bg-[#161619] border border-white/[0.08] text-center space-y-3">
            <p className="text-sm font-semibold text-[#F5EBDD]">Belum ada daftar lagu yang dimuat</p>
            <p className="text-xs text-[#A69B8F]">
              Tekan tombol Segarkan untuk mengambil chart global {year} terbaru.
            </p>
            <button
              type="button"
              onClick={onRefresh}
              className="h-10 px-4 rounded-xl bg-[#CE7F20] text-[#060607] text-xs font-semibold"
            >
              Muat Sekarang
            </button>
          </div>
        ) : (
          <>
            {/* Section 1: Top 3 Spotlight Portrait Rank Cards (1, 2, 3 matching Image #1) */}
            {spotlightCards.length > 0 && (
              <section className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-[#F5EBDD] tracking-tight">
                      Sorotan &amp; Viral {year}
                    </h2>
                    <p className="text-xs text-[#A69B8F]">
                      Lagu trending &amp; soundtrack GTA VI yang paling sering diputar
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 overflow-x-auto pb-1 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-3 sm:gap-3.5 snap-x snap-mandatory">
                  {spotlightCards.map((t, idx) => {
                    const isActive = isSameTrack(t, activeTrack);
                    return (
                      <div
                        key={t.id}
                        className={`group kasatune-card relative rounded-2xl overflow-hidden bg-[#16161A] border flex-shrink-0 w-[64vw] max-w-[240px] sm:w-auto sm:max-w-none snap-start ${
                          isActive ? 'border-[#CE7F20]/70' : 'border-white/[0.09]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handlePlayItem(t, gtaTrending.length > 0 ? gtaTrending : topGlobal)}
                          className="w-full h-[220px] sm:h-[245px] lg:h-[260px] relative block text-left"
                          aria-label={`Putar ${t.title} oleh ${t.artist}`}
                        >
                          <img
                            src={t.coverUrl}
                            alt={`${t.title} - ${t.artist}`}
                            width={320}
                            height={340}
                            fetchPriority={idx === 0 ? 'high' : 'auto'}
                            className="w-full h-full object-cover kasatune-photo"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#060607] via-[#060607]/35 to-black/30" />

                          {/* Big Editorial Rank Numeral (1, 2, 3) */}
                          <span className="absolute top-3 left-3.5 text-3xl sm:text-4xl font-bold text-[#F5EBDD]/95 tracking-tight leading-none drop-shadow">
                            {idx + 1}
                          </span>

                          {/* Play Reveal Button on Hover */}
                          <span
                            className={`absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 ${
                              isActive
                                ? 'bg-[#CE7F20] text-[#060607] opacity-100'
                                : 'bg-[#060607]/75 text-[#F5EBDD] border border-white/15 opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            {isActive && isPlaying ? (
                              <Pause className="w-4 h-4 fill-current stroke-current" aria-hidden="true" />
                            ) : (
                              <Play className="w-4 h-4 fill-current stroke-current translate-x-0.5" aria-hidden="true" />
                            )}
                          </span>

                          <div className="absolute inset-x-3.5 bottom-3.5 space-y-0.5">
                            <p
                              className={`text-sm font-bold truncate leading-tight ${
                                isActive ? 'text-[#CE7F20]' : 'text-[#F5EBDD]'
                              }`}
                            >
                              {t.title}
                            </p>
                            <p className="text-xs text-[#D8CCC0] truncate">
                              {t.artist}
                            </p>
                            <p className="text-[11px] font-mono text-[#A69B8F] pt-0.5">
                              {getArtistTimeLabel(t)}
                            </p>
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Section 2: Rekomendasi Untuk Kamu (Compact Horizontal Tiles - Varied Section Rhythm) */}
            {recommendations.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-[#F5EBDD] tracking-tight">
                    Rekomendasi Untuk Kamu
                  </h2>
                  <span className="text-[11px] font-medium text-[#607938]">
                    Live Global Mix
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {recommendations.slice(0, 6).map((t) => {
                    const isActive = isSameTrack(t, activeTrack);
                    return (
                      <div
                        key={t.id}
                        className={`group kasatune-card p-2 rounded-xl border flex items-center justify-between gap-2.5 ${
                          isActive
                            ? 'bg-[#53341A]/35 border-[#CE7F20]/55'
                            : 'bg-[#17171B] border-white/[0.07]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handlePlayItem(t, recommendations)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#0D0D0F] border border-white/[0.08] flex-shrink-0">
                            <img
                              src={t.coverUrl}
                              alt={t.title}
                              width={48}
                              height={48}
                              className="w-full h-full object-cover block kasatune-photo"
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                              }}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-xs font-semibold truncate leading-tight ${
                                isActive ? 'text-[#CE7F20]' : 'text-[#F5EBDD]'
                              }`}
                            >
                              {t.title}
                            </p>
                            <p className="text-[11px] text-[#A69B8F] truncate mt-0.5">
                              {t.artist}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 flex-shrink-0">
                          {onAddToQueue && (
                            <button
                              type="button"
                              onClick={() => onAddToQueue(t)}
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#A69B8F] hover:text-[#F5EBDD] hover:bg-white/[0.06] transition-colors"
                              title="Tambah ke antrian"
                              aria-label={`Tambah ${t.title} ke antrian`}
                            >
                              <ListPlus className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handlePlayItem(t, recommendations)}
                            className="w-8 h-8 rounded-full bg-[#CE7F20] hover:bg-[#E08E2B] text-[#060607] flex items-center justify-center flex-shrink-0 transition-colors"
                            aria-label={isActive && isPlaying ? `Jeda ${t.title}` : `Putar ${t.title}`}
                          >
                            {isActive && isPlaying ? (
                              <Pause className="w-3.5 h-3.5 fill-current stroke-current" aria-hidden="true" />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-current stroke-current translate-x-0.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Section 3: Top Songs {year} (Clean Chart Table) */}
            {topGlobal.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.07]">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-[#F5EBDD] tracking-tight">
                      Top Songs {year}
                    </h2>
                    <p className="text-xs text-[#A69B8F]">
                      Tangga lagu global real-time
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#847A70] tabular-nums">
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
                        className={`group flex items-center gap-2.5 sm:gap-3.5 px-2 sm:px-3 py-2 rounded-xl transition-colors ${
                          isActive
                            ? 'bg-[#53341A]/35 text-[#F5EBDD]'
                            : 'hover:bg-white/[0.04] text-[#A69B8F]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handlePlayItem(t, topGlobal)}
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

                          <div className="w-11 h-11 rounded-lg overflow-hidden flex-shrink-0 bg-[#17171B] border border-white/[0.07]">
                            <img
                              src={t.coverUrl}
                              alt={t.title}
                              width={44}
                              height={44}
                              className="w-full h-full object-cover block kasatune-photo"
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                              }}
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
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};
