/**
 * DynamicLyrics Component
 * Expressive kinetic synced lyrics theater:
 * - Dynamic expressive font (.kasatune-lyric-font) with scale & contrast focus on active line
 * - Continuous smart auto-scroll (without redundant Auto toggle button) that gently pauses
 *   only for a few seconds if the listener scrolls manually
 * - Smooth top/bottom scroll-fade mask (.kasatune-lyrics-mask)
 * - Back-to-NowPlaying button & Expand-to-Wide-Theater toggle
 */

import React, { useEffect, useRef, useState } from 'react';
import { AlignLeft, Music, Maximize2, Minimize2, Disc3 } from 'lucide-react';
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
      className="w-full h-full bg-[#111114] rounded-2xl border border-white/[0.08] flex flex-col overflow-hidden select-none relative"
    >
      {/* Top Header (No Auto button, clean Back-to-NowPlaying & Theater Expand controls) */}
      <div className="min-h-[48px] px-4 py-2.5 flex items-center justify-between gap-2 border-b border-white/[0.06] z-20 flex-shrink-0 bg-[#0D0D0F]">
        <div className="min-w-0">
          <p className="font-semibold text-[11px] uppercase tracking-[0.12em] text-[#CE7F20] leading-none">
            Lirik
          </p>
          <p className="text-xs font-medium text-[#F5EBDD] truncate mt-1">
            {trackTitle}
            {artistName ? <span className="text-[#847A70]"> &middot; {artistName}</span> : null}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {onBackToNowPlaying && (
            <button
              type="button"
              onClick={onBackToNowPlaying}
              className="hidden lg:flex h-8 px-2.5 rounded-lg bg-[#17171B] border border-white/[0.08] text-[#A69B8F] hover:text-[#F5EBDD] hover:border-[#CE7F20]/40 text-[11px] font-medium items-center gap-1.5 transition-colors"
              title="Kembali ke tampilan Now Playing"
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
              className="hidden lg:flex w-8 h-8 rounded-lg bg-[#17171B] border border-white/[0.08] text-[#A69B8F] hover:text-[#F5EBDD] hover:border-[#CE7F20]/40 items-center justify-center transition-colors"
              title={isExpanded ? 'Perkecil panel lirik' : 'Perluas tampilan lirik'}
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

      {/* Main Scrollable Dynamic Lyrics Viewport */}
      <div
        ref={containerRef}
        onWheel={handleUserManualScroll}
        onTouchMove={handleUserManualScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden px-5 sm:px-7 pt-8 pb-28 md:pb-24 scroll-smooth relative custom-scrollbar kasatune-lyrics-mask"
      >
        <div className={`space-y-4 ${isExpanded ? 'max-w-3xl w-full mx-auto py-4 sm:py-6 space-y-6' : ''}`}>
          {isLoading && lyrics.length === 0 && !plainLyrics ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-20">
              <div className="w-40 h-4 rounded bg-white/[0.06]" />
              <div className="w-56 h-4 rounded bg-white/[0.05]" />
              <p className="text-xs text-[#A69B8F] pt-1">Menyelaraskan lirik untuk {trackTitle}...</p>
            </div>
          ) : lyrics.length > 0 ? (
            <>
              {isIntro && (
                <div className="py-1.5 px-3 rounded-lg bg-[#17171B] border border-white/[0.08] w-fit text-xs text-[#A69B8F] mb-2">
                  Intro &middot; Vokal masuk di {formatTime(lyrics[0].timeMs)}
                </div>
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
                    className={`group kasatune-lyric-line w-full text-left flex flex-col items-start rounded-xl px-3 py-2.5 -mx-3 ${
                      isActive
                        ? 'bg-[#CE7F20]/10 border-l-2 border-[#CE7F20] pl-4 scale-[1.01]'
                        : 'hover:bg-white/[0.04] border-l-2 border-transparent pl-3'
                    }`}
                  >
                    <div className="w-full flex items-baseline justify-between gap-3">
                      <p
                        className={`kasatune-lyric-font leading-snug break-words max-w-full transition-colors duration-300 ${
                          isActive
                            ? isExpanded
                              ? 'text-[#FFF6E8] font-extrabold text-2xl sm:text-4xl drop-shadow-[0_2px_18px_rgba(206,127,32,0.28)]'
                              : 'text-[#FFF6E8] font-extrabold text-xl sm:text-2xl drop-shadow-[0_2px_14px_rgba(206,127,32,0.25)]'
                            : isNext
                            ? 'text-[#D8CCC0] group-hover:text-[#FFF6E8] font-bold text-base sm:text-lg opacity-85'
                            : isPast
                            ? 'text-[#6E665D] group-hover:text-[#F5EBDD] font-semibold text-sm sm:text-base opacity-70'
                            : 'text-[#A69B8F] group-hover:text-[#F5EBDD] font-semibold text-base sm:text-lg opacity-85'
                        }`}
                      >
                        {isMusicalBreak ? (
                          <span className="text-xs sm:text-sm text-[#A69B8F] italic flex items-center gap-2 font-sans">
                            <Music className="w-4 h-4 inline text-[#CE7F20]" aria-hidden="true" />
                            <span>(Instrumental)</span>
                          </span>
                        ) : (
                          line.text
                        )}
                      </p>
                      <span
                        className={`text-[10px] font-mono tabular-nums flex-shrink-0 transition-opacity ${
                          isActive
                            ? 'text-[#CE7F20] opacity-100'
                            : 'text-[#847A70] opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        {formatTime(line.timeMs)}
                      </span>
                    </div>

                    {line.subText && (
                      <p
                        className={`leading-normal mt-1 ${
                          isActive
                            ? 'text-[#CE7F20] font-medium text-xs sm:text-sm'
                            : isPast
                            ? 'text-[#6A6159] font-normal text-xs'
                            : 'text-[#847A70] font-normal text-xs'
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
              <pre className="kasatune-lyric-font text-base sm:text-lg text-[#D8CCC0] leading-relaxed whitespace-pre-wrap">
                {plainLyrics}
              </pre>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-2.5 py-20 text-[#847A70]">
              <AlignLeft className="w-7 h-7 text-[#A69B8F]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#F5EBDD]">Lirik belum tersedia</h3>
              <p className="text-xs text-[#A69B8F] max-w-[240px]">
                Database lirik belum memiliki teks tersinkron untuk lagu ini.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
