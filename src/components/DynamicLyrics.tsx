/**
 * DynamicLyrics Component (Expandable Focus Lyrics View / Slide-Over Glass Stage)
 * - Pure deep black background (#050507) with textured ambient #FF6B35 + terracotta + twilight bloom & SVG film grain
 * - Tall readable typography (#FAFAFA active, #8E8E93 / dimmed inactive), zero Auto button, zero clunky highlight boxes
 * - Clean header with Back to Now Playing, Focus Expand toggle, and Close button
 */

import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Disc3, X } from 'lucide-react';
import type { LyricLine } from '../utils/lrcParser';
import { findActiveLyricIndex, formatTime } from '../utils/lrcParser';
import type { AlbumColors } from '../hooks/useAlbumColor';

interface DynamicLyricsProps {
  lyrics: LyricLine[];
  plainLyrics?: string | null;
  currentProgressMs: number;
  colors: AlbumColors;
  isLoading: boolean;
  onSeek: (timeMs: number) => void;
  trackTitle: string;
  artistName?: string;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onBackToNowPlaying?: () => void;
  onClose?: () => void;
}

export const DynamicLyrics: React.FC<DynamicLyricsProps> = ({
  lyrics,
  plainLyrics,
  currentProgressMs,
  isLoading,
  onSeek,
  trackTitle,
  artistName,
  isExpanded = false,
  onToggleExpand,
  onBackToNowPlaying,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const manualPauseUntilRef = useRef<number>(0);
  const [, setScrollTick] = useState(0);
  const activeIndex = findActiveLyricIndex(lyrics, currentProgressMs);

  useEffect(() => {
    manualPauseUntilRef.current = 0;
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [trackTitle]);

  useEffect(() => {
    if (activeIndex === -1) return;
    if (Date.now() < manualPauseUntilRef.current) return;

    if (activeLineRef.current && containerRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeIndex]);

  const handleUserManualScroll = () => {
    manualPauseUntilRef.current = Date.now() + 4000;
    setScrollTick((t) => t + 1);
  };

  const isIntro = lyrics.length > 0 && activeIndex === -1 && lyrics[0].timeMs > 2500;

  return (
    <section
      aria-label="Lirik Lagu"
      className="w-full h-full kasatune-lyrics-bg rounded-2xl border border-white/[0.07] flex flex-col overflow-hidden select-none relative shadow-[0_24px_64px_rgba(0,0,0,0.75)]"
    >
      <div className="absolute inset-0 kasatune-grain pointer-events-none z-0" aria-hidden="true" />

      {/* Minimal Header */}
      <div className="relative z-20 min-h-[50px] px-5 py-2.5 flex items-center justify-between gap-2 border-b border-white/[0.06] flex-shrink-0 bg-[#050507]/70 backdrop-blur-md">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#FAFAFA] truncate">
            {trackTitle}
          </p>
          {artistName && (
            <p className="text-[11px] text-[#8E8E93] truncate">
              {artistName}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {onBackToNowPlaying && (
            <button
              type="button"
              onClick={onBackToNowPlaying}
              className="hidden lg:flex h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] text-[#FAFAFA] text-[11px] font-medium items-center gap-1.5 transition-colors"
              aria-label="Kembali ke tampilan Now Playing"
            >
              <Disc3 className="w-3.5 h-3.5 text-[#FF6B35]" aria-hidden="true" />
              <span>Now Playing</span>
            </button>
          )}

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="hidden lg:flex w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] text-[#FAFAFA] items-center justify-center transition-colors"
              title={isExpanded ? 'Perkecil tampilan lirik' : 'Perluas tampilan lirik'}
              aria-label={isExpanded ? 'Perkecil panel lirik' : 'Perluas tampilan lirik'}
            >
              {isExpanded ? (
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="hidden lg:flex w-8 h-8 rounded-lg text-[#8E8E93] hover:text-[#FAFAFA] items-center justify-center transition-colors"
              aria-label="Tutup lirik"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Main Scrollable Lyrics Stage */}
      <div
        ref={containerRef}
        onWheel={handleUserManualScroll}
        onTouchMove={handleUserManualScroll}
        className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden px-5 sm:px-8 pt-10 pb-28 md:pb-24 scroll-smooth custom-scrollbar kasatune-lyrics-mask"
      >
        <div className={`space-y-5 ${isExpanded ? 'max-w-3xl w-full mx-auto py-8 space-y-6' : ''}`}>
          {isLoading && lyrics.length === 0 && !plainLyrics ? (
            <div className="space-y-3 py-20">
              <div className="w-44 h-4 rounded bg-white/[0.06]" />
              <div className="w-60 h-4 rounded bg-white/[0.04]" />
            </div>
          ) : lyrics.length > 0 ? (
            <>
              {isIntro && (
                <p className="text-xs text-[#FF6B35] font-medium pb-2">
                  Vokal masuk di {formatTime(lyrics[0].timeMs)}
                </p>
              )}

              {lyrics.map((line, index) => {
                const isActive = index === activeIndex;
                const isPast = activeIndex !== -1 && index < activeIndex;
                const isNext = activeIndex !== -1 && index === activeIndex + 1;
                const isMusicalBreak = line.text === '♪';

                return (
                  <button
                    key={line.id}
                    type="button"
                    ref={isActive ? activeLineRef : null}
                    onClick={() => {
                      manualPauseUntilRef.current = 0;
                      onSeek(line.timeMs);
                    }}
                    className={`group kasatune-lyric-line w-full text-left flex flex-col items-start py-1.5 transition-all ${
                      isActive ? 'scale-[1.01]' : ''
                    }`}
                  >
                    <p
                      className={`kasatune-lyric-font leading-[1.4] break-words max-w-full transition-colors duration-300 ${
                        isActive
                          ? isExpanded
                            ? 'text-[#FAFAFA] font-bold text-2xl sm:text-[34px] drop-shadow-[0_2px_20px_rgba(255,107,53,0.32)]'
                            : 'text-[#FAFAFA] font-bold text-xl sm:text-[24px] drop-shadow-[0_2px_16px_rgba(255,107,53,0.28)]'
                          : isNext
                          ? 'text-[#FAFAFA]/72 group-hover:text-[#FAFAFA] font-semibold text-base sm:text-[18px]'
                          : isPast
                          ? 'text-[#8E8E93]/55 group-hover:text-[#FAFAFA]/85 font-medium text-[15px] sm:text-base'
                          : 'text-[#8E8E93] group-hover:text-[#FAFAFA] font-medium text-base sm:text-[17px]'
                      }`}
                    >
                      {isMusicalBreak ? 'Instrumental' : line.text}
                    </p>

                    {line.subText && (
                      <p
                        className={`leading-normal mt-1 ${
                          isActive
                            ? 'text-[#FF7A30] font-medium text-xs sm:text-sm'
                            : 'text-[#8E8E93]/70 font-normal text-xs'
                        }`}
                      >
                        {line.subText}
                      </p>
                    )}
                  </button>
                );
              })}
            </>
          ) : plainLyrics ? (
            <div className="space-y-4 py-4">
              <pre className="kasatune-lyric-font text-base sm:text-lg text-[#FAFAFA]/85 leading-relaxed whitespace-pre-wrap">
                {plainLyrics}
              </pre>
            </div>
          ) : (
            <div className="py-24 text-center">
              <p className="text-sm font-medium text-[#FAFAFA]">Lirik belum tersedia</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
