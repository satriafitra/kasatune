/**
 * DynamicLyrics Component
 * Clean pure-black lyrics stage with layered modern orange + warm multi-tone gradient (.kasatune-lyrics-bg):
 * - Tall proportional dynamic display font (Outfit / Plus Jakarta Sans) so lines never look squished
 * - Box-free active lyric highlight (pure bright cream contrast + smooth focus, zero clunky boxes)
 * - Continuous smooth auto-scroll (without redundant Auto toggle)
 * - Minimal header with Back to Now Playing & Expand Theater icon
 */

import React, { useEffect, useRef, useState } from 'react';
import { AlignLeft, Maximize2, Minimize2, Disc3 } from 'lucide-react';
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
      className="w-full h-full kasatune-lyrics-bg rounded-2xl border border-white/[0.08] flex flex-col overflow-hidden select-none relative"
    >
      {/* Clean Transparent Top Header */}
      <div className="min-h-[48px] px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 border-b border-white/[0.07] z-20 flex-shrink-0 bg-[#070708]/75">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#F5EBDD] truncate">
            {trackTitle}
          </p>
          {artistName && (
            <p className="text-[11px] text-[#A69B8F] truncate">
              {artistName}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {onBackToNowPlaying && (
            <button
              type="button"
              onClick={onBackToNowPlaying}
              className="hidden lg:flex h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] text-[#D8CCC0] hover:text-[#F5EBDD] text-[11px] font-medium items-center gap-1.5 transition-colors"
              title="Kembali ke Now Playing"
              aria-label="Kembali ke tampilan Now Playing"
            >
              <Disc3 className="w-3.5 h-3.5 text-[#CE7F20]" aria-hidden="true" />
              <span>Now Playing</span>
            </button>
          )}

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="hidden lg:flex w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] text-[#D8CCC0] hover:text-[#F5EBDD] items-center justify-center transition-colors"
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
        </div>
      </div>

      {/* Main Scrollable Lyrics Stage */}
      <div
        ref={containerRef}
        onWheel={handleUserManualScroll}
        onTouchMove={handleUserManualScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden px-5 sm:px-7 pt-8 pb-28 md:pb-24 scroll-smooth relative custom-scrollbar kasatune-lyrics-mask"
      >
        <div className={`space-y-4 ${isExpanded ? 'max-w-3xl w-full mx-auto py-6 space-y-6' : ''}`}>
          {isLoading && lyrics.length === 0 && !plainLyrics ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-20">
              <div className="w-40 h-4 rounded bg-white/[0.08]" />
              <div className="w-56 h-4 rounded bg-white/[0.05]" />
              <p className="text-xs text-[#A69B8F] pt-1">Menyelaraskan lirik...</p>
            </div>
          ) : lyrics.length > 0 ? (
            <>
              {isIntro && (
                <p className="text-xs text-[#CE7F20]/90 font-medium pb-2">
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
                            ? 'text-[#FFFFFF] font-bold text-2xl sm:text-[32px] drop-shadow-[0_2px_20px_rgba(218,108,28,0.35)]'
                            : 'text-[#FFFFFF] font-bold text-xl sm:text-[24px] drop-shadow-[0_2px_16px_rgba(218,108,28,0.3)]'
                          : isNext
                          ? 'text-[#F5EBDD]/75 group-hover:text-[#FFFFFF] font-semibold text-base sm:text-[18px]'
                          : isPast
                          ? 'text-[#F5EBDD]/38 group-hover:text-[#F5EBDD]/80 font-medium text-[15px] sm:text-base'
                          : 'text-[#F5EBDD]/58 group-hover:text-[#F5EBDD]/90 font-medium text-base sm:text-[17px]'
                      }`}
                    >
                      {isMusicalBreak ? 'Instrumental' : line.text}
                    </p>

                    {line.subText && (
                      <p
                        className={`leading-normal mt-1 ${
                          isActive
                            ? 'text-[#E89B5B] font-medium text-xs sm:text-sm'
                            : 'text-[#F5EBDD]/40 font-normal text-xs'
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
              <pre className="kasatune-lyric-font text-base sm:text-lg text-[#F5EBDD]/85 leading-relaxed whitespace-pre-wrap">
                {plainLyrics}
              </pre>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-2.5 py-20 text-[#847A70]">
              <AlignLeft className="w-7 h-7 text-[#A69B8F]" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#F5EBDD]">Lirik belum tersedia</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
