/**
 * DynamicLyrics Component
 * Modern editorial synced lyrics theater:
 * - Smooth top & bottom scroll-fade mask (.kasatune-lyrics-mask)
 * - Active line focus with crisp contrast, warm orange accent bar, and clickable seek timestamps
 * - Optional Theater Expand toggle (docked right column vs centered wide stage)
 * - Clean loading, plain-text, and empty states (R-27)
 */

import React, { useEffect, useRef, useState } from 'react';
import { Compass, AlignLeft, Music, Maximize2, Minimize2 } from 'lucide-react';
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
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const activeIndex = findActiveLyricIndex(lyrics, currentProgressMs);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [trackTitle]);

  useEffect(() => {
    if (!autoScroll || activeIndex === -1) return;

    if (activeLineRef.current && containerRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeIndex, autoScroll]);

  const isIntro = lyrics.length > 0 && activeIndex === -1 && lyrics[0].timeMs > 2500;

  return (
    <section
      aria-label="Lirik Lagu"
      className="w-full h-full bg-[#111114] rounded-2xl border border-white/[0.08] flex flex-col overflow-hidden select-none relative"
    >
      {/* Top Header */}
      <div className="min-h-[50px] px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 border-b border-white/[0.06] z-20 flex-shrink-0 bg-[#0D0D0F]">
        <div className="min-w-0">
          <p className="font-semibold text-[11px] uppercase tracking-[0.12em] text-[#CE7F20] leading-none">
            Lirik Tersinkron
          </p>
          <p className="text-xs font-medium text-[#F5EBDD] truncate mt-1">
            {trackTitle}
            {artistName ? <span className="text-[#847A70]"> &middot; {artistName}</span> : null}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {lyrics.length > 0 && (
            <button
              type="button"
              onClick={() => setAutoScroll((v) => !v)}
              className={`h-8 px-2.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 border transition-colors ${
                autoScroll
                  ? 'bg-[#607938]/20 text-[#F5EBDD] border-[#607938]'
                  : 'bg-[#17171A] text-[#A69B8F] border-white/[0.08] hover:text-[#F5EBDD]'
              }`}
              title={autoScroll ? 'Auto-scroll aktif' : 'Auto-scroll nonaktif'}
              aria-pressed={autoScroll}
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Auto</span>
            </button>
          )}

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="hidden lg:flex w-8 h-8 rounded-lg bg-[#17171A] border border-white/[0.08] text-[#A69B8F] hover:text-[#F5EBDD] hover:border-[#CE7F20]/40 items-center justify-center transition-colors"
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

      {/* Main Scrollable Lyrics Stage with Top/Bottom Mask */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden px-5 sm:px-7 pt-10 pb-28 md:pb-24 scroll-smooth relative custom-scrollbar kasatune-lyrics-mask"
      >
        <div className={`space-y-5 ${isExpanded ? 'max-w-3xl w-full mx-auto py-4 sm:py-6 space-y-6' : ''}`}>
        {isLoading && lyrics.length === 0 && !plainLyrics ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-20">
            <div className="w-40 h-4 rounded bg-white/[0.06]" />
            <div className="w-56 h-4 rounded bg-white/[0.05]" />
            <p className="text-xs text-[#A69B8F] pt-1">Menyelaraskan lirik untuk {trackTitle}...</p>
          </div>
        ) : lyrics.length > 0 ? (
          <>
            {isIntro && (
              <div className="py-1.5 px-3 rounded-lg bg-[#17171A] border border-white/[0.08] w-fit text-xs text-[#A69B8F] mb-2">
                Intro &middot; Vokal masuk di {formatTime(lyrics[0].timeMs)}
              </div>
            )}

            {lyrics.map((line, index) => {
              const isActive = index === activeIndex;
              const isPast = activeIndex !== -1 && index < activeIndex;
              const isMusicalBreak = line.text === '♪';

              return (
                <button
                  key={line.id}
                  type="button"
                  ref={isActive ? activeLineRef : null}
                  onClick={() => onSeek(line.timeMs)}
                  className={`group w-full text-left flex flex-col items-start rounded-xl px-3 py-2 -mx-3 transition-all duration-300 ${
                    isActive
                      ? 'bg-[#CE7F20]/10 border-l-2 border-[#CE7F20] pl-4'
                      : 'hover:bg-white/[0.04] border-l-2 border-transparent pl-3'
                  }`}
                >
                  <div className="w-full flex items-baseline justify-between gap-3">
                    <p
                      className={`leading-snug break-words max-w-full transition-colors duration-300 ${
                        isActive
                          ? isExpanded
                            ? 'text-[#FFF4E3] font-bold text-2xl sm:text-3xl'
                            : 'text-[#FFF4E3] font-bold text-lg sm:text-xl'
                          : isPast
                          ? 'text-[#756C63] group-hover:text-[#F5EBDD] font-medium text-sm sm:text-base'
                          : 'text-[#A69B8F] group-hover:text-[#F5EBDD] font-medium text-sm sm:text-base'
                      }`}
                    >
                      {isMusicalBreak ? (
                        <span className="text-xs sm:text-sm text-[#A69B8F] italic flex items-center gap-2">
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
            <pre className="font-sans text-sm sm:text-base text-[#D3C6B7] leading-relaxed whitespace-pre-wrap">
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
