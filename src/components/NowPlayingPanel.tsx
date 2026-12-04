/**
 * NowPlayingPanel Component
 * Minimal, clean Right Panel:
 * - True 1:1 square rounded album cover (never squished/rectangular)
 * - Clean Title + Artist + Favorite Heart
 * - Spacious vertical Mini Lyrics Window (pure black + modern orange/multi-tone gradient)
 *   with crisp readable typography and Expand button
 * - Compact Upcoming tracks preview
 */

import React, { useMemo } from 'react';
import { Heart, ListMusic, Maximize2 } from 'lucide-react';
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
}) => {
  const activeIndex = findActiveLyricIndex(lyrics, currentProgressMs);

  const visibleMiniLines = useMemo(() => {
    if (lyrics.length === 0) return [];
    const center = activeIndex >= 0 ? activeIndex : 0;
    const start = Math.max(0, center - 1);
    const end = Math.min(lyrics.length, start + 5);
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
      className="w-full h-full bg-[#0D0D0F] rounded-2xl border border-white/[0.08] flex flex-col overflow-hidden select-none"
    >
      {/* Minimal Header */}
      <div className="h-11 px-4 flex items-center justify-between flex-shrink-0">
        <span className="text-xs font-semibold text-[#A69B8F] tracking-tight">
          Now Playing
        </span>

        <button
          type="button"
          onClick={onOpenQueue}
          className="relative w-8 h-8 rounded-lg flex items-center justify-center text-[#A69B8F] hover:text-[#F5EBDD] hover:bg-white/[0.06] transition-colors"
          title="Lihat antrian"
          aria-label="Lihat antrian"
        >
          <ListMusic className="w-4 h-4" aria-hidden="true" />
          {queueCount > 0 && (
            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#CE7F20]" />
          )}
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 pt-1 pb-24 space-y-4 custom-scrollbar flex flex-col">
        {/* 1. True 1:1 Square Rounded Cover Artwork (never stretched horizontally) */}
        <div className="group relative w-full max-w-[204px] aspect-square mx-auto rounded-2xl overflow-hidden bg-[#151519] border border-white/[0.09] shadow-[0_14px_34px_rgba(0,0,0,0.5)] flex-shrink-0">
          <img
            src={activeTrack.coverUrl}
            alt={`${activeTrack.title} - ${activeTrack.artist}`}
            width={204}
            height={204}
            className="w-full h-full object-cover kasatune-photo"
            onError={(e) => {
              (e.currentTarget as HTMLElement).style.display = 'none';
            }}
          />
        </div>

        {/* 2. Title + Artist + Favorite Heart */}
        <div className="flex items-center justify-between gap-2 flex-shrink-0">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-bold text-[#F5EBDD] truncate leading-snug">
              {activeTrack.title}
            </h2>
            <p className="text-xs text-[#A69B8F] truncate mt-0.5">
              {activeTrack.artist}
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleLike}
            className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
              isLiked
                ? 'text-[#CE7F20]'
                : 'text-[#847A70] hover:text-[#F5EBDD]'
            }`}
            title={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
            aria-label={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#CE7F20]' : ''}`} aria-hidden="true" />
          </button>
        </div>

        {/* 3. Tall Vertical Mini Lyrics Window (Black + Modern Orange Ambient Gradient) */}
        <div className="relative rounded-2xl kasatune-lyrics-bg border border-white/[0.08] px-4 py-4 min-h-[210px] flex-1 flex flex-col justify-start overflow-y-auto custom-scrollbar">
          <button
            type="button"
            onClick={onExpandLyrics}
            className="sticky top-0 ml-auto -mb-7 w-7 h-7 rounded-lg bg-white/[0.08] hover:bg-[#CE7F20]/30 text-[#E6DDD3] hover:text-[#FFFFFF] flex items-center justify-center transition-colors z-10 flex-shrink-0"
            title="Perbesar lirik"
            aria-label="Perbesar jendela lirik"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {isLoadingLyrics && lyrics.length === 0 && !plainLyrics ? (
            <div className="space-y-3 pt-2 pr-8">
              <div className="h-4 w-4/5 rounded bg-white/[0.08]" />
              <div className="h-4 w-3/5 rounded bg-white/[0.05]" />
              <div className="h-4 w-2/3 rounded bg-white/[0.04]" />
            </div>
          ) : visibleMiniLines.length > 0 ? (
            <div className="space-y-3 pr-7 pt-1">
              {visibleMiniLines.map(({ line, isCurrent, isPast }) => (
                <button
                  key={line.id}
                  type="button"
                  onClick={() => onSeekMs(line.timeMs)}
                  className={`kasatune-lyric-line w-full text-left block transition-all ${
                    isCurrent
                      ? 'kasatune-lyric-font text-[17px] font-bold leading-[1.38] text-[#FFFFFF]'
                      : isPast
                      ? 'kasatune-lyric-font text-[14px] font-medium leading-[1.45] text-[#F5EBDD]/40 hover:text-[#F5EBDD]/80'
                      : 'kasatune-lyric-font text-[14px] font-medium leading-[1.45] text-[#F5EBDD]/65 hover:text-[#F5EBDD]/95'
                  }`}
                >
                  {line.text === '♪' ? 'Instrumental' : line.text}
                </button>
              ))}
            </div>
          ) : plainLyrics ? (
            <button
              type="button"
              onClick={onExpandLyrics}
              className="text-left pr-7 pt-1 kasatune-lyric-font text-[14px] text-[#F5EBDD]/85 line-clamp-6 leading-relaxed"
            >
              {plainLyrics}
            </button>
          ) : (
            <p className="text-xs text-[#847A70] pt-2 pr-7">
              Lirik belum tersedia untuk lagu ini.
            </p>
          )}
        </div>

        {/* 4. Compact Upcoming Tracks (2 clean rows so initial fold stays clean) */}
        {upcomingTracks.length > 0 && (
          <div className="space-y-1 pt-1.5 border-t border-white/[0.06] flex-shrink-0">
            {upcomingTracks.slice(0, 2).map((item, idx) => (
              <button
                key={`${item.id}-np-${idx}`}
                type="button"
                onClick={() => onSelectUpcomingTrack(item)}
                className="group w-full py-1.5 px-1 rounded-xl hover:bg-white/[0.04] flex items-center justify-between gap-2.5 text-left transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-lg overflow-hidden bg-[#17171B] flex-shrink-0">
                    <img
                      src={item.coverUrl}
                      alt={item.title}
                      width={32}
                      height={32}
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
                    <p className="text-[11px] text-[#847A70] truncate mt-0.5">
                      {item.artist}
                    </p>
                  </div>
                </div>

                <span className="text-[11px] font-mono tabular-nums text-[#847A70] flex-shrink-0">
                  {formatDuration(item.durationMs)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
