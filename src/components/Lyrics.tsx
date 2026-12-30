/**
 * Lyrics, in the deck colour. The same lines are used in the deck, in the phone
 * player and on the full page (/lyrics). Click a line to jump there.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { LyricLine } from '../utils/lrcParser';
import { findActiveLyricIndex, formatTime } from '../utils/lrcParser';
import type { LyricsState } from '../hooks/useMusicSync';
import type { DeckTheme } from '../utils/deckColor';
import { displayClock, useClock } from '../utils/clock';
import { Art } from './ui/Art';

/** What to show when a song has no lines to sing along to. */
const LyricsFallback: React.FC<{ state: LyricsState; onRetry?: () => void }> = ({ state, onRetry }) => {
  if (state.status === 'loading') {
    return (
      <div className="space-y-4" role="status" aria-label="Loading lyrics">
        {[80, 60, 72, 45].map((w) => (
          <div key={w} className="h-[0.8em] rounded-full bg-current opacity-[0.16]" style={{ width: `${w}%` }} />
        ))}
      </div>
    );
  }
  const failed = state.status === 'error';
  return (
    <div role={failed ? 'alert' : undefined}>
      <p className="t-title">{failed ? 'Couldn’t load the lyrics' : state.instrumental ? 'This song is instrumental' : 'No lyrics for this song yet'}</p>
      <p className="t-note mt-2 max-w-[34ch]">
        {failed ? 'Check your connection, then try again.' : state.instrumental ? 'Sit back and listen.' : 'We only show lyrics we could match to the song.'}
      </p>
      {failed && onRetry && (
        <button type="button" onClick={onRetry} className="btn btn-neutral k-press mt-5">
          Try again
        </button>
      )}
    </div>
  );
};

const LyricRow = React.memo<{ line: LyricLine; isActive: boolean; onPick: (timeMs: number) => void }>(({ line, isActive, onPick }) => (
  <button type="button" className="lyric" aria-current={isActive ? 'true' : undefined} onClick={() => onPick(line.timeMs)}>
    {line.text === '♪' ? 'Instrumental' : line.text}
    {line.subText && <span className="block mt-[0.25em] text-[0.55em] font-medium leading-[1.4] tracking-normal">{line.subText}</span>}
  </button>
));

export interface LyricsProps {
  songId: string;
  state: LyricsState;
  onRetry: () => void;
  onSeekMs: (timeMs: number) => void;
}

export const Lyrics: React.FC<LyricsProps & { className?: string }> = ({ songId, state, onRetry, onSeekMs, className = '' }) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const pausedUntil = useRef(0);
  const lines = state.lines;
  // Re-renders only when the line changes, not on every clock tick
  const activeIndex = useClock(displayClock, (ms) => findActiveLyricIndex(lines, ms));
  // Scrolling by hand brings every line back into focus for a moment
  const [isReading, setIsReading] = useState(false);
  const readingTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(readingTimer.current), []);
  const seekRef = useRef(onSeekMs);
  seekRef.current = onSeekMs;
  const pick = useCallback((timeMs: number) => {
    pausedUntil.current = 0;
    setIsReading(false);
    seekRef.current(timeMs);
  }, []);

  useEffect(() => {
    pausedUntil.current = 0;
    if (boxRef.current) boxRef.current.scrollTop = 0;
  }, [songId]);

  const firstScroll = useRef(true);
  useEffect(() => {
    if (activeIndex === -1 || Date.now() < pausedUntil.current) return;
    // Scroll this list only (scrollIntoView would also move the page around it)
    const box = boxRef.current;
    const el = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!box || !el) return;
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    const jump = firstScroll.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: top - box.clientHeight * 0.38, behavior: jump ? 'auto' : 'smooth' });
    firstScroll.current = false;
  }, [activeIndex, lines]);

  const onManualScroll = () => {
    pausedUntil.current = Date.now() + 4000;
    setIsReading(true);
    window.clearTimeout(readingTimer.current);
    readingTimer.current = window.setTimeout(() => setIsReading(false), 4000);
  };
  const isIntro = lines.length > 0 && activeIndex === -1 && lines[0].timeMs > 2500;

  return (
    <section aria-label="Lyrics" className={`h-full min-h-0 ${className}`}>
      <div ref={boxRef} onWheel={onManualScroll} onTouchMove={onManualScroll} className="lyrics-scroll" data-focus={activeIndex !== -1 && !isReading}>
        <div className="pt-[2.5em] pb-[7em] flex flex-col gap-[0.62em]">
          {lines.length > 0 ? (
            <>
              {(state.approximate || isIntro) && (
                <p className="t-note">{isIntro ? `Vocals start at ${formatTime(lines[0].timeMs)}` : 'Timed for another version of this song, so lines may be slightly early or late.'}</p>
              )}
              {lines.map((line, i) => (
                <LyricRow key={line.id} line={line} isActive={i === activeIndex} onPick={pick} />
              ))}
            </>
          ) : state.plain ? (
            <>
              <p className="t-note">These lyrics aren’t synced to the song.</p>
              <p className="whitespace-pre-wrap break-words text-[0.72em] font-semibold leading-[1.55]">{state.plain}</p>
            </>
          ) : (
            <LyricsFallback state={state} onRetry={onRetry} />
          )}
        </div>
      </div>
    </section>
  );
};

/** The full lyrics page. The song is named only when the deck is folded away. */
export const LyricsStage: React.FC<
  LyricsProps & { theme: DeckTheme; title: string; artist: string; coverUrl: string; showSong: boolean; onClose: () => void }
> = ({ theme, title, artist, coverUrl, showSong, onClose, ...lyrics }) => (
  <div className="stage on-deck" style={{ '--deck-bg': theme.bg, '--deck-ink': theme.ink } as React.CSSProperties}>
    <div className="stage-body k-fade-in">
      {showSong ? (
        <div className="flex items-center gap-3 pt-2 pr-14 flex-shrink-0">
          <span className="w-11 flex-shrink-0">
            <Art src={coverUrl} size={64} />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-[0.9375rem] font-bold leading-snug">{title}</h1>
            <p className="t-note truncate">{artist}</p>
          </div>
        </div>
      ) : (
        <h1 className="sr-only">
          Lyrics: {title} by {artist}
        </h1>
      )}
      <button type="button" onClick={onClose} className="icon-btn stage-close k-press" aria-label="Close full-screen lyrics" title="Close">
        <X className="w-5 h-5" aria-hidden="true" />
      </button>
      <Lyrics {...lyrics} className="stage-lyrics" />
    </div>
  </div>
);
