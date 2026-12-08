/**
 * DynamicLyrics Component (Expandable Focus Lyrics View / Slide-Over Glass Stage)
 * - Pure deep black background (#050507) with textured ambient #FF6B35 + terracotta + twilight bloom & SVG film grain
 * - Tall readable typography (#FAFAFA active, #8E8E93 / dimmed inactive), zero Auto button, zero clunky highlight boxes
 * - Clean header with Back to Now Playing, Focus Expand toggle, and Close button
 */

import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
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
  onSelectArtist?: (artistName: string) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onBackToNowPlaying?: () => void;
  onClose?: () => void;
  /** 'bare' drops the card chrome and header (mobile player sheet). */
  variant?: 'card' | 'bare';
}

export const DynamicLyrics: React.FC<DynamicLyricsProps> = ({
  lyrics,
  plainLyrics,
  currentProgressMs,
  colors,
  isLoading,
  onSeek,
  trackTitle,
  artistName,
  onSelectArtist,
  isExpanded = false,
  onToggleExpand,
  onBackToNowPlaying,
  onClose,
  variant = 'card',
}) => {
  const isBare = variant === 'bare';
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
      className={`kasatune-on-photo w-full h-full flex flex-col overflow-hidden select-none relative ${
        isBare
          ? ''
          : 'kasatune-lyrics-bg rounded-2xl border border-white/[0.08] shadow-[0_24px_64px_rgba(0,0,0,0.65)] transition-colors duration-500'
      }`}
      style={isBare ? undefined : { backgroundColor: colors.lyricsSurfaceBg }}
    >
      {/* Minimal Header */}
      {!isBare && (
      <div
        className="relative z-20 min-h-[50px] px-5 py-2.5 flex items-center justify-between gap-2 border-b border-white/[0.08] flex-shrink-0 transition-colors duration-500"
        style={{ backgroundColor: colors.lyricsHeaderBg }}
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white truncate">
            {trackTitle}
          </p>
          {artistName && (
            onSelectArtist ? (
              <button
                type="button"
                onClick={() => onSelectArtist(artistName)}
                className="text-[11px] text-white/65 hover:text-white hover:underline truncate block max-w-full text-left transition-colors"
                title={`Lihat halaman album ${artistName}`}
              >
                {artistName}
              </button>
            ) : (
              <p className="text-[11px] text-white/65 truncate">
                {artistName}
              </p>
            )
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {(onBackToNowPlaying || onToggleExpand) && (
            <button
              type="button"
              onClick={onBackToNowPlaying || onToggleExpand}
              className="hidden lg:flex w-8 h-8 rounded-lg bg-white/[0.10] hover:bg-white/[0.20] text-white items-center justify-center transition-colors"
              title={onBackToNowPlaying || isExpanded ? 'Perkecil ke Now Playing' : 'Perbesar lirik'}
              aria-label={onBackToNowPlaying || isExpanded ? 'Perkecil lirik' : 'Perbesar tampilan lirik'}
            >
              {onBackToNowPlaying || isExpanded ? (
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
              className="hidden lg:flex w-8 h-8 rounded-lg text-white/65 hover:text-white items-center justify-center transition-colors"
              aria-label="Tutup lirik"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      )}

      {/* Main Scrollable Lyrics Stage */}
      <div
        ref={containerRef}
        onWheel={handleUserManualScroll}
        onTouchMove={handleUserManualScroll}
        className={`relative z-10 flex-1 overflow-y-auto overflow-x-hidden px-5 sm:px-6 scroll-smooth custom-scrollbar kasatune-lyrics-mask ${
          isBare ? 'pt-6 pb-16' : 'pt-8 pb-28 md:pb-12'
        }`}
      >
        <div className={`flex flex-col ${isExpanded ? 'max-w-3xl w-full mx-auto py-8 gap-6' : 'gap-4 py-2'}`}>
          {isLoading && lyrics.length === 0 && !plainLyrics ? (
            <div className="space-y-3 py-20">
              <div className="w-44 h-4 rounded bg-white/[0.06]" />
              <div className="w-60 h-4 rounded bg-white/[0.04]" />
            </div>
          ) : lyrics.length > 0 ? (
            <>
              {isIntro && (
                <p className="text-xs text-white/75 font-medium pb-2">
                  Vokal masuk di {formatTime(lyrics[0].timeMs)}
                </p>
              )}

              {lyrics.map((line, index) => {
                const isActive = index === activeIndex;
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
                    className={`group kasatune-lyric-line kasatune-lyric-font w-full text-left flex flex-col items-start py-1 ${
                      isActive ? 'kasatune-lyric-active' : 'kasatune-lyric-inactive'
                    }`}
                  >
                    <p
                      className={`break-words max-w-full leading-[1.32] tracking-[-0.02em] ${
                        isExpanded
                          ? 'text-[28px] sm:text-[36px] lg:text-[40px]'
                          : 'text-[22px] sm:text-2xl'
                      } ${isActive ? 'font-extrabold' : 'font-bold'}`}
                    >
                      {isMusicalBreak ? 'Instrumental' : line.text}
                    </p>

                    {line.subText && (
                      <p
                        className={`leading-[1.4] mt-1.5 ${
                          isActive
                            ? 'text-white/85 font-semibold text-xs sm:text-sm'
                            : 'text-white/65 font-medium text-xs'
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
              <pre className="kasatune-lyric-font text-base sm:text-lg text-white/85 leading-relaxed whitespace-pre-wrap">
                {plainLyrics}
              </pre>
            </div>
          ) : (
            <div className="py-24 text-center">
              <p className="text-sm font-medium text-white/80">Lirik belum tersedia</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
