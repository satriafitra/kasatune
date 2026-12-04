/**
 * NowPlayingPanel Component
 * Default Right Panel modeled after the clean Now Playing card reference:
 * - Header with Now Playing status and quick Queue access
 * - Prominent rounded album cover with hover zoom + warm ambient accent
 * - Embedded Mini Synced Lyrics Window ("jendela kecil lirik") with dynamic typography
 *   and an Expand button to open the full Dynamic Lyrics Theater
 * - Up Next 3-track preview list clickable for instant playback
 */

import React, { useMemo } from 'react';
import {
  Disc3,
  Heart,
  ListMusic,
  Maximize2,
  Mic2,
  Play,
  ListPlus,
} from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import { findActiveLyricIndex, type LyricLine } from '../utils/lrcParser';

interface NowPlayingPanelProps {
  activeTrack: BackendRadioheadTrack;
  isPlaying: boolean;
  isLiked: boolean;
  onToggleLike: () => void;
  lyrics: LyricLine[];
  plainLyrics?: string | null;
  currentProgressMs: number;
  isLoadingLyrics: boolean;
  onSeekMs: (timeMs: number) => void;
  onExpandLyrics: () => void;
  onOpenQueue: () => void;
  queueCount: number;
  upcomingTracks: BackendRadioheadTrack[];
  onSelectUpcomingTrack: (track: BackendRadioheadTrack) => void;
  onAddToQueue?: (track: BackendRadioheadTrack) => void;
}

export const NowPlayingPanel: React.FC<NowPlayingPanelProps> = ({
  activeTrack,
  isPlaying,
  isLiked,
  onToggleLike,
  lyrics,
  plainLyrics,
  currentProgressMs,
  isLoadingLyrics,
  onSeekMs,
  onExpandLyrics,
  onOpenQueue,
  queueCount,
  upcomingTracks,
  onSelectUpcomingTrack,
  onAddToQueue,
}) => {
  const activeIndex = findActiveLyricIndex(lyrics, currentProgressMs);

  const visibleMiniLines = useMemo(() => {
    if (lyrics.length === 0) return [];
    const center = activeIndex >= 0 ? activeIndex : 0;
    const start = Math.max(0, center - 1);
    const end = Math.min(lyrics.length, start + 4);
    return lyrics.slice(start, end).map((line, i) => ({
      line,
      isCurrent: activeIndex >= 0 ? start + i === activeIndex : i === 0,
      isPast: activeIndex >= 0 ? start + i < activeIndex : false,
    }));
  }, [lyrics, activeIndex]);

  const formatDuration = (ms: number) => {
    if (!ms || ms <= 0) return '3:30';
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <aside
      aria-label="Sedang Diputar"
      className="w-full h-full bg-[#111114] rounded-2xl border border-white/[0.08] flex flex-col overflow-hidden select-none"
    >
      {/* Top Header matching Image 3 */}
      <div className="min-h-[48px] px-4 py-2.5 flex items-center justify-between border-b border-white/[0.06] bg-[#0D0D0F] flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Disc3
            className={`w-4 h-4 text-[#CE7F20] flex-shrink-0 ${
              isPlaying ? 'animate-spin-slow' : ''
            }`}
            aria-hidden="true"
          />
          <span className="text-xs font-semibold text-[#F5EBDD] tracking-tight truncate">
            Now Playing
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenQueue}
          className="h-7 px-2.5 rounded-lg bg-[#17171B] border border-white/[0.08] hover:border-[#CE7F20]/45 text-[11px] font-medium text-[#A69B8F] hover:text-[#F5EBDD] flex items-center gap-1.5 transition-colors"
          title="Lihat antrian lengkap"
        >
          <ListMusic className="w-3.5 h-3.5 text-[#CE7F20]" aria-hidden="true" />
          <span>Antrian</span>
          {queueCount > 0 && (
            <span className="text-[10px] font-mono tabular-nums px-1 rounded bg-[#CE7F20] text-[#060607] font-bold leading-tight">
              {queueCount}
            </span>
          )}
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-24 space-y-4 custom-scrollbar">
        {/* 1. Prominent Rounded Cover Artwork (Image 3 centerpiece) */}
        <div className="group relative w-full aspect-square max-h-[250px] rounded-2xl overflow-hidden bg-[#17171B] border border-white/[0.1] shadow-[0_18px_40px_rgba(0,0,0,0.55)]">
          <img
            src={activeTrack.coverUrl}
            alt={`${activeTrack.title} - ${activeTrack.artist}`}
            width={320}
            height={320}
            className="w-full h-full object-cover kasatune-photo"
            onError={(e) => {
              (e.currentTarget as HTMLElement).style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060607]/60 via-transparent to-transparent pointer-events-none" />
        </div>

        {/* 2. Track Title + Artist + Quick Actions */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-[#F5EBDD] truncate leading-snug">
              {activeTrack.title}
            </h2>
            <p className="text-xs text-[#A69B8F] truncate mt-0.5">
              {activeTrack.artist}
            </p>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            {onAddToQueue && (
              <button
                type="button"
                onClick={() => onAddToQueue(activeTrack)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A69B8F] hover:text-[#F5EBDD] hover:bg-white/[0.06] transition-colors"
                title="Tambah ke antrian"
                aria-label="Tambah lagu ini ke antrian"
              >
                <ListPlus className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleLike}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                isLiked
                  ? 'text-[#CE7F20]'
                  : 'text-[#A69B8F] hover:text-[#F5EBDD] hover:bg-white/[0.06]'
              }`}
              title={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
              aria-label={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
            >
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#CE7F20]' : ''}`} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 3. Mini Synced Lyrics Window ("jendela kecil lirik", expandable) */}
        <div className="rounded-2xl bg-[#16161B] border border-white/[0.08] overflow-hidden">
          <div className="px-3.5 py-2 border-b border-white/[0.06] flex items-center justify-between gap-2 bg-[#131317]">
            <div className="flex items-center gap-1.5 min-w-0">
              <Mic2 className="w-3.5 h-3.5 text-[#CE7F20] flex-shrink-0" aria-hidden="true" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#F5EBDD]">
                Lirik
              </span>
            </div>

            <button
              type="button"
              onClick={onExpandLyrics}
              className="h-7 px-2 rounded-lg bg-[#1D1D23] hover:bg-[#CE7F20]/20 border border-white/[0.08] hover:border-[#CE7F20]/50 text-[11px] font-medium text-[#F5EBDD] flex items-center gap-1 transition-colors"
              title="Perbesar jendela lirik"
              aria-label="Perbesar jendela lirik"
            >
              <Maximize2 className="w-3 h-3 text-[#CE7F20]" aria-hidden="true" />
              <span>Perbesar</span>
            </button>
          </div>

          <div className="px-3.5 py-3 min-h-[112px] flex flex-col justify-center space-y-2">
            {isLoadingLyrics && lyrics.length === 0 && !plainLyrics ? (
              <div className="space-y-2 py-2">
                <div className="h-3.5 w-3/4 rounded bg-white/[0.06]" />
                <div className="h-3 w-1/2 rounded bg-white/[0.04]" />
              </div>
            ) : visibleMiniLines.length > 0 ? (
              visibleMiniLines.map(({ line, isCurrent, isPast }) => (
                <button
                  key={line.id}
                  type="button"
                  onClick={() => {
                    onSeekMs(line.timeMs);
                  }}
                  className={`kasatune-lyric-line w-full text-left truncate block rounded-lg px-2 py-1 -mx-2 transition-all ${
                    isCurrent
                      ? 'kasatune-lyric-font text-sm font-bold text-[#FFF5E6] bg-[#CE7F20]/15 border-l-2 border-[#CE7F20] pl-2.5'
                      : isPast
                      ? 'text-xs font-medium text-[#736A61] hover:text-[#F5EBDD]'
                      : 'text-xs font-medium text-[#A69B8F] hover:text-[#F5EBDD]'
                  }`}
                  title={line.text}
                >
                  {line.text === '♪' ? '(Instrumental)' : line.text}
                </button>
              ))
            ) : plainLyrics ? (
              <button
                type="button"
                onClick={onExpandLyrics}
                className="text-left space-y-1.5 group w-full"
              >
                <p className="text-xs text-[#D8CCC0] line-clamp-3 leading-relaxed">
                  {plainLyrics}
                </p>
                <span className="text-[11px] font-medium text-[#CE7F20] inline-block">
                  Ketuk Perbesar untuk membaca lengkap
                </span>
              </button>
            ) : (
              <p className="text-xs text-[#847A70] py-2">
                Lirik tersinkron belum tersedia untuk lagu ini.
              </p>
            )}
          </div>
        </div>

        {/* 4. Compact Up Next List (matching bottom rows in Image 3) */}
        {upcomingTracks.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-white/[0.06]">
            <div className="flex items-center justify-between px-0.5 pt-1">
              <span className="text-[11px] font-semibold text-[#A69B8F]">
                Berikutnya
              </span>
              <button
                type="button"
                onClick={onOpenQueue}
                className="text-[11px] text-[#CE7F20] hover:underline font-medium"
              >
                Semua
              </button>
            </div>

            <div className="space-y-1">
              {upcomingTracks.slice(0, 3).map((item, idx) => (
                <button
                  key={`${item.id}-np-${idx}`}
                  type="button"
                  onClick={() => onSelectUpcomingTrack(item)}
                  className="group w-full p-1.5 rounded-xl hover:bg-white/[0.05] flex items-center justify-between gap-2.5 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#17171B] border border-white/[0.07] flex-shrink-0 relative">
                      <img
                        src={item.coverUrl}
                        alt={item.title}
                        width={36}
                        height={36}
                        className="w-full h-full object-cover kasatune-photo"
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#F5EBDD] truncate leading-tight">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#A69B8F] truncate mt-0.5">
                        {item.artist}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <Play className="w-3 h-3 text-[#CE7F20] opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
                    <span className="text-[11px] font-mono tabular-nums text-[#847A70]">
                      {formatDuration(item.durationMs)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
