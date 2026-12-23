/**
 * DynamicLyrics Component (Expandable Focus Lyrics View / Slide-Over Glass Stage)
 * - Pure deep black background (#050507) with textured ambient #FF5E2B + terracotta + twilight bloom & SVG film grain
 * - Tall readable typography (#FAFAFA active, #8E8E93 / dimmed inactive), zero Auto button, zero clunky highlight boxes
 * - Clean header with Back to Now Playing, Focus Expand toggle, and Close button
 */

import React, { useCallback, useEffect, useRef } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
import type { LyricLine } from '../utils/lrcParser';
import { findActiveLyricIndex, formatTime } from '../utils/lrcParser';
import type { AlbumColors } from '../hooks/useAlbumColor';
import type { LyricsState } from '../hooks/useMusicSync';
import { displayClock, useClock } from '../utils/clock';

/** What to show when a song has no lines to sing along to. */
export const LyricsFallback: React.FC<{ state: LyricsState; onRetry?: () => void; className?: string }> = ({ state, onRetry, className = '' }) => {
  if (state.status === 'loading') {
    return (
      <div className={`space-y-3 ${className}`} role="status" aria-label="Loading lyrics">
        <div className="w-4/5 max-w-[260px] h-4 rounded bg-white/[0.10]" />
        <div className="w-3/5 max-w-[200px] h-4 rounded bg-white/[0.07]" />
        <div className="w-2/3 max-w-[220px] h-4 rounded bg-white/[0.05]" />
      </div>
    );
  }
  const failed = state.status === 'error';
  return (
    <div className={className} role={failed ? 'alert' : undefined}>
      <p className="text-sm font-semibold text-white/90">
        {failed ? 'Couldn’t load the lyrics' : state.instrumental ? 'This song is instrumental' : 'No lyrics for this song yet'}
      </p>
      <p className="text-xs text-white/60 mt-1 leading-relaxed">
        {failed ? 'Check your connection, then try again.' : state.instrumental ? 'Sit back and listen.' : 'We only show lyrics we could match to the song.'}
      </p>
      {failed && onRetry && (
        <button type="button" onClick={onRetry} className="k-press mt-3 h-9 px-4 rounded-full bg-white/[0.14] hover:bg-white/[0.22] text-white text-[13px] font-semibold">
          Try again
        </button>
      )}
    </div>
  );
};

interface DynamicLyricsProps {
  state: LyricsState;
  onRetry?: () => void;
  colors: AlbumColors;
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

const LyricRow = React.memo<{
  line: LyricLine;
  isActive: boolean;
  isExpanded: boolean;
  onPick: (timeMs: number) => void;
  activeRef: React.RefObject<HTMLButtonElement | null>;
}>(({ line, isActive, isExpanded, onPick, activeRef }) => (
  <button
    type="button"
    ref={isActive ? activeRef : null}
    aria-current={isActive ? 'true' : undefined}
    onClick={() => onPick(line.timeMs)}
    className={`group kasatune-lyric-line kasatune-lyric-font w-full text-left flex flex-col items-start py-1 ${
      isActive ? 'kasatune-lyric-active' : 'kasatune-lyric-inactive'
    }`}
  >
    <span
      className={`block break-words max-w-full leading-[1.32] tracking-[-0.02em] font-bold ${
        isExpanded ? 'text-[28px] sm:text-[36px] lg:text-[40px]' : 'text-[22px] sm:text-2xl'
      }`}
    >
      {line.text === '♪' ? 'Instrumental' : line.text}
    </span>
    {line.subText && (
      <span className={`block leading-[1.4] mt-1.5 font-medium text-xs sm:text-sm ${isActive ? 'text-white/85' : 'text-white/65'}`}>{line.subText}</span>
    )}
  </button>
));

export const DynamicLyrics: React.FC<DynamicLyricsProps> = ({
  state,
  onRetry,
  colors,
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
  const lyrics = state.lines;
  const plainLyrics = state.plain;
  // Re-renders only when the line changes, not on every clock tick
  const activeIndex = useClock(displayClock, (ms) => findActiveLyricIndex(lyrics, ms));
  const onSeekRef = useRef(onSeek);
  onSeekRef.current = onSeek;
  const pickLine = useCallback((timeMs: number) => {
    manualPauseUntilRef.current = 0;
    onSeekRef.current(timeMs);
  }, []);

  useEffect(() => {
    manualPauseUntilRef.current = 0;
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [trackTitle]);

  useEffect(() => {
    if (activeIndex === -1) return;
    if (Date.now() < manualPauseUntilRef.current) return;

    // Scroll this list only (scrollIntoView would also move the page around it)
    const box = containerRef.current;
    const el = activeLineRef.current;
    if (box && el) {
      const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
      box.scrollTo({ top: top - box.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' });
    }
  }, [activeIndex, lyrics]);

  const handleUserManualScroll = () => {
    manualPauseUntilRef.current = Date.now() + 4000;
  };

  const isIntro = lyrics.length > 0 && activeIndex === -1 && lyrics[0].timeMs > 2500;

  return (
    <section
      aria-label="Lyrics"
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
                title={`Go to ${artistName}`}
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
              title={onBackToNowPlaying || isExpanded ? 'Back to Now Playing' : 'Expand lyrics'}
              aria-label={onBackToNowPlaying || isExpanded ? 'Collapse lyrics' : 'Expand lyrics view'}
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
              aria-label="Close lyrics"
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
          {lyrics.length > 0 ? (
            <>
              {state.approximate && (
                <p className="text-xs text-white/60 pb-1">Timed for another version of this song, so lines may be slightly early or late.</p>
              )}
              {isIntro && (
                <p className="text-xs text-white/75 font-medium pb-2">
                  Vocals start at {formatTime(lyrics[0].timeMs)}
                </p>
              )}

              {lyrics.map((line, index) => (
                <LyricRow
                  key={line.id}
                  line={line}
                  isActive={index === activeIndex}
                  isExpanded={isExpanded}
                  onPick={pickLine}
                  activeRef={activeLineRef}
                />
              ))}
            </>
          ) : plainLyrics ? (
            <div className="space-y-3 py-4">
              <p className="text-xs text-white/60">These lyrics aren’t synced to the song.</p>
              <pre className="kasatune-lyric-font text-base sm:text-lg text-white/85 leading-relaxed whitespace-pre-wrap">
                {plainLyrics}
              </pre>
            </div>
          ) : (
            <LyricsFallback state={state} onRetry={onRetry} className="py-20" />
          )}
        </div>
      </div>
    </section>
  );
};
