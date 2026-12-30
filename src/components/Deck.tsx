/**
 * The deck: the player that is always there.
 *   Deck       desktop, a permanent panel on the left; also inside DeckSheet
 *   Spine      the deck closed (desktop when collapsed, always on tablets)
 *   Lip        phones: the front edge of the deck with the page links under it
 *   DeckSheet  the deck opened over the page (tablet from the left, phone from below)
 */
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Heart,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import type { DeckTheme } from '../utils/deckColor';
import { formatTime } from '../utils/lrcParser';
import { KasatuneMark } from './KasatuneLogo';
import { Lyrics, type LyricsProps } from './Lyrics';
import { Queue, type QueueProps } from './Queue';
import { TrackActionsContext, TrackMenu, type TrackActions } from './TrackMenu';
import { Art } from './ui/Art';
import { Tabs, fitOf, fitStyle, type TabItem } from './ui/Layout';
import { Platter } from './ui/Platter';
import { PositionScrubber, PositionTime, Scrubber, useSeconds } from './ui/Scrubber';

export type DeckMode = 'record' | 'lyrics' | 'queue';

export interface DeckPlayer {
  track: BackendRadioheadTrack;
  theme: DeckTheme;
  durationSec: number;
  isPlaying: boolean;
  isBuffering: boolean;
  isShuffle: boolean;
  isRepeat: boolean;
  isLiked: boolean;
  volume: number;
  /** The songs that play next: the listener's queue, then what follows. */
  next: Array<{ track: BackendRadioheadTrack; play: () => void }>;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onToggleLike: () => void;
  onVolume: (volume: number) => void;
  onSeek: (sec: number) => void;
  onOpenArtist: (name: string) => void;
}

const themeVars = (theme: DeckTheme, base?: string) => ({ '--deck-bg': theme.bg, '--deck-ink': theme.ink, ...(base && { '--deck-base': base }) }) as React.CSSProperties;

const PlayPause: React.FC<{ player: DeckPlayer; className?: string; icon?: string; bare?: boolean }> = ({ player, className = '', icon = 'w-6 h-6', bare = false }) => {
  const Icon = player.isPlaying ? Pause : Play;
  return (
    <button
      type="button"
      onClick={player.onTogglePlay}
      aria-label={player.isPlaying ? 'Pause' : 'Play'}
      aria-busy={player.isBuffering}
      className={`${bare ? 'icon-btn' : 'play-btn'} k-press relative ${className}`}
    >
      {player.isBuffering && (
        <svg aria-hidden="true" viewBox="0 0 40 40" className="k-buffer-ring absolute -inset-[5px] w-[calc(100%+10px)] h-[calc(100%+10px)]">
          <circle cx="20" cy="20" r="18.6" fill="none" stroke="var(--deck-ink)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="30 90" />
        </svg>
      )}
      <Icon className={`${icon} fill-current ${player.isPlaying ? '' : 'translate-x-[1px]'}`} aria-hidden="true" />
    </button>
  );
};

/** A song change: the new title widens into place. */
const SongInfo: React.FC<{ player: DeckPlayer; compact: boolean }> = ({ player, compact }) => {
  const { track, isLiked } = player;
  return (
    <div>
      <h2 key={track.id} className="deck-title k-fade-in" data-fit={compact ? 'xl' : fitOf(track.title)} style={fitStyle(track.title)} title={track.title}>
        {track.title}
      </h2>
      <div className="flex items-center gap-1 -mr-2 min-h-10">
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => player.onOpenArtist(track.artist)} className="link deck-soft block max-w-full truncate text-left text-[0.9375rem] font-medium" title={`Go to ${track.artist}`}>
            {track.artist}
          </button>
        </div>
        <button type="button" onClick={player.onToggleLike} aria-pressed={isLiked} aria-label={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'} className="icon-btn k-press deck-like">
          <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
        <TrackMenu track={track} alwaysVisible />
      </div>
    </div>
  );
};

const Volume: React.FC<{ player: DeckPlayer }> = ({ player: { volume, onVolume } }) => {
  const last = useRef(volume > 0 ? volume : 0.85);
  if (volume > 0) last.current = volume;
  const Icon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  return (
    <div className="flex items-center gap-0.5">
      <button type="button" onClick={() => onVolume(volume === 0 ? last.current : 0)} className="icon-btn k-press" aria-label={volume === 0 ? 'Unmute' : 'Mute'} title={volume === 0 ? 'Unmute' : 'Mute'}>
        <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
      </button>
      <div className="w-[60px] flex">
        <Scrubber value={volume * 100} max={100} onSeek={(v) => onVolume(v / 100)} label="Volume" unit="percent" />
      </div>
    </div>
  );
};

interface DeckProps {
  player: DeckPlayer;
  mode: DeckMode;
  onMode: (mode: DeckMode) => void;
  lyrics: LyricsProps;
  queue: QueueProps;
  /** Desktop: fold the deck into its spine. */
  onCollapse?: () => void;
  /** Tablet and phone: put the opened deck away. */
  onClose?: () => void;
  onExpandLyrics?: () => void;
  onGoHome?: () => void;
  headerProps?: React.HTMLAttributes<HTMLDivElement>;
  style?: React.CSSProperties;
}

export const Deck: React.FC<DeckProps> = ({ player, mode, onMode, lyrics, queue, onCollapse, onClose, onExpandLyrics, onGoHome, headerProps, style }) => {
  const { track, theme, durationSec } = player;
  // The colour before this one stays underneath until the new one has spread
  const [base, setBase] = useState(theme.bg);
  const tabs: TabItem<DeckMode>[] = [
    { id: 'record', label: 'Record' },
    { id: 'lyrics', label: 'Lyrics' },
    { id: 'queue', label: 'Queue', count: queue.manualQueue.length },
  ];

  return (
    <aside className="deck on-deck" aria-label="Player" style={{ ...themeVars(theme, base), ...style }}>
      <span key={theme.bg} className="deck-wash" aria-hidden="true" onAnimationEnd={() => setBase(theme.bg)} />

      <div {...headerProps} className={`flex items-center justify-between gap-2 pl-6 pr-3.5 h-[3.75rem] flex-shrink-0 ${headerProps?.className || ''}`}>
        {onClose ? (
          <button type="button" data-autofocus onClick={onClose} className="icon-btn k-press -ml-2.5" aria-label="Close player">
            <ChevronDown className="w-6 h-6 md:rotate-90" aria-hidden="true" />
          </button>
        ) : (
          <button type="button" onClick={onGoHome} className="k-press flex items-center gap-2.5 rounded-[4px]" aria-label="Kasatune, go to Home">
            <KasatuneMark className="h-[19px]" />
            <span className="font-extrabold text-[1.0625rem] tracking-[-0.03em] [font-stretch:var(--k-wide)]">Kasatune</span>
          </button>
        )}
        <div className="flex items-center">
          <div className="hidden md:block">
            <Volume player={player} />
          </div>
          {onCollapse && (
            <button type="button" onClick={onCollapse} className="icon-btn k-press" aria-label="Fold the player" title="Fold the player">
              <PanelLeftClose className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {mode === 'record' ? (
        <Platter id={track.id} cover={track.coverUrl} isPlaying={player.isPlaying} durationSec={durationSec} onSeek={player.onSeek} />
      ) : (
        <div key={mode} className="relative flex-1 min-h-0 k-fade-in">
          {mode === 'lyrics' ? (
            <Lyrics {...lyrics} className="px-6 text-[1.4375rem]" />
          ) : (
            <Queue {...queue} />
          )}
        </div>
      )}

      <div className="deck-info pt-3">
        <SongInfo player={player} compact={mode !== 'record'} />

        <div className="mt-3">
          <PositionScrubber durationSec={durationSec} onSeek={player.onSeek} />
          <div className="deck-soft flex justify-between text-xs tabular-nums -mt-0.5">
            <span>
              <PositionTime />
            </span>
            <span>{durationSec > 0 ? formatTime(durationSec * 1000) : '--:--'}</span>
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between -mx-1.5">
          <button type="button" onClick={player.onToggleShuffle} aria-pressed={player.isShuffle} aria-label="Shuffle" title="Shuffle" className="icon-btn k-press">
            <Shuffle className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
          <button type="button" onClick={player.onPrev} aria-label="Previous song" className="icon-btn k-press !w-12 !h-12">
            <SkipBack className="w-6 h-6 fill-current" aria-hidden="true" />
          </button>
          <PlayPause player={player} />
          <button type="button" onClick={player.onNext} aria-label="Next song" className="icon-btn k-press !w-12 !h-12">
            <SkipForward className="w-6 h-6 fill-current" aria-hidden="true" />
          </button>
          <button type="button" onClick={player.onToggleRepeat} aria-pressed={player.isRepeat} aria-label="Repeat" title="Repeat" className="icon-btn k-press">
            <Repeat className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        {mode === 'record' && player.next.length > 0 && (
          <div className="next-strip mt-5" role="group" aria-label="Up next">
            {player.next.slice(0, 6).map(({ track: t, play }, i) => (
              <button key={`${t.id}-${i}`} type="button" onClick={play} aria-label={`Next: ${t.title} by ${t.artist}`} title={`${t.title}, ${t.artist}`}>
                <Art src={t.coverUrl} size={64} />
              </button>
            ))}
          </div>
        )}

        <div className="mt-2 mb-2 flex items-center justify-between gap-2">
          <Tabs items={tabs} value={mode} onChange={onMode} label="Player view" className="min-w-0" />
          {mode === 'lyrics' && onExpandLyrics && (lyrics.state.lines.length > 0 || lyrics.state.plain) && (
            <button type="button" onClick={onExpandLyrics} className="icon-btn k-press -mr-2" aria-label="Open full-screen lyrics" title="Full screen">
              <Maximize2 className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};

const ProgressLine: React.FC<{ durationSec: number; axis: 'X' | 'Y' }> = ({ durationSec, axis }) => {
  const sec = useSeconds(2);
  return <span style={{ transform: `scale${axis}(${durationSec > 0 ? Math.min(1, sec / durationSec) : 0})` }} />;
};

export const Spine: React.FC<{ player: DeckPlayer; onOpen: () => void; onGoHome: () => void }> = ({ player, onOpen, onGoHome }) => {
  const { track, theme } = player;
  return (
    <aside className="spine on-deck" aria-label="Player" style={themeVars(theme)}>
      <button type="button" onClick={onGoHome} className="icon-btn k-press !text-[var(--deck-ink)]" aria-label="Kasatune, go to Home" title="Home">
        <KasatuneMark className="h-[19px]" />
      </button>
      <button type="button" onClick={onOpen} className="icon-btn k-press" aria-label="Open the player" title="Open the player">
        <PanelLeftOpen className="w-5 h-5" aria-hidden="true" />
      </button>
      <button type="button" onClick={onOpen} className="flex-1 min-h-0 w-full flex justify-center" tabIndex={-1} aria-hidden="true" title={`${track.title}, ${track.artist}`}>
        <span className="spine-title">
          <strong key={track.id} className="k-fade-in">
            {track.title}
          </strong>
        </span>
      </button>
      <button type="button" onClick={onOpen} className="rounded-full" aria-label={`Open player: ${track.title} by ${track.artist}`}>
        <Art src={track.coverUrl} size={56} active playing={player.isPlaying} className="w-14 h-14" />
      </button>
      <PlayPause player={player} className="!w-12 !h-12" icon="w-5 h-5" />
      <button type="button" onClick={player.onPrev} className="icon-btn k-press" aria-label="Previous song">
        <SkipBack className="w-5 h-5 fill-current" aria-hidden="true" />
      </button>
      <button type="button" onClick={player.onNext} className="icon-btn k-press" aria-label="Next song">
        <SkipForward className="w-5 h-5 fill-current" aria-hidden="true" />
      </button>
      <span className="spine-line" aria-hidden="true">
        <ProgressLine durationSec={player.durationSec} axis="Y" />
      </span>
    </aside>
  );
};

export const Lip: React.FC<{ player: DeckPlayer; onOpen: () => void; children: React.ReactNode }> = ({ player, onOpen, children }) => {
  const { track } = player;
  return (
    <div className="lip on-deck" style={themeVars(player.theme)}>
      <div className="lip-song">
        <span className="lip-disc" aria-hidden="true">
          <Art src={track.coverUrl} size={92} active playing={player.isPlaying} />
        </span>
        <button type="button" onClick={onOpen} className="relative min-w-0 flex-1 h-full pl-[5.25rem] text-left" aria-label={`Open player: ${track.title} by ${track.artist}`}>
          <span key={track.id} className="block k-fade-in">
            <span className="block truncate text-[0.9375rem] font-bold leading-tight">{track.title}</span>
            <span className="deck-soft block truncate text-[0.8125rem] leading-tight mt-0.5">{track.artist}</span>
          </span>
        </button>
        <PlayPause player={player} bare className="!w-12 !h-12" />
        <button type="button" onClick={player.onNext} className="icon-btn k-press !w-12 !h-12" aria-label="Next song">
          <SkipForward className="w-[22px] h-[22px] fill-current" aria-hidden="true" />
        </button>
      </div>
      <span className="lip-line" aria-hidden="true">
        <ProgressLine durationSec={player.durationSec} axis="X" />
      </span>
      {children}
    </div>
  );
};

/** The deck over the page. The Back button, Escape and (phone) a pull down put it away. */
export const DeckSheet: React.FC<{ onClosed: () => void; deck: Omit<DeckProps, 'onClose' | 'headerProps' | 'style'> }> = ({ onClosed, deck }) => {
  const [closing, setClosing] = useState(false);
  const [dragY, setDragY] = useState(0);
  const dragRef = useRef<{ startY: number; active: boolean } | null>(null);
  const afterRef = useRef<(() => void) | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;

  const finish = useCallback(() => {
    setClosing(true);
    setTimeout(() => onClosedRef.current(), 260);
    const after = afterRef.current;
    afterRef.current = null;
    after?.();
  }, []);

  /** Close, then run `after` (e.g. open an artist) once the history is settled. */
  const close = useCallback(
    (after?: () => void) => {
      afterRef.current = after || null;
      if (window.history.state?.kasatuneSheet) window.history.back(); // popstate below finishes the close
      else finish();
    },
    [finish]
  );

  useEffect(() => {
    if (!window.history.state?.kasatuneSheet) {
      window.history.pushState({ ...(window.history.state || {}), kasatuneSheet: true }, '');
    }
    const before = document.activeElement as HTMLElement | null;
    boxRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
    const onPop = () => {
      if (!window.history.state?.kasatuneSheet) finish();
    };
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.k-menu, .k-sheet')) return;
      if (e.key === 'Escape') close();
      if (e.key !== 'Tab') return;
      const items = [...(boxRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled):not([tabindex="-1"]), [tabindex="0"]') || [])].filter((el) => el.offsetParent !== null);
      const [first, last] = [items[0], items[items.length - 1]];
      const at = document.activeElement;
      if (e.shiftKey && at === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && (at === last || !boxRef.current?.contains(at))) {
        e.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, [close, finish]);

  // Leaving the page from inside the deck closes it first
  const base = useContext(TrackActionsContext);
  const actions = useMemo<TrackActions | null>(
    () => base && { ...base, openArtist: base.openArtist && ((name, track) => close(() => base.openArtist?.(name, track))) },
    [base, close]
  );
  const player: DeckPlayer = { ...deck.player, onOpenArtist: (name) => close(() => deck.player.onOpenArtist(name)) };

  const release = () => {
    const wasActive = dragRef.current?.active;
    dragRef.current = null;
    if (!wasActive) return;
    if (dragY > 110) close();
    else setDragY(0);
  };

  return (
    <TrackActionsContext.Provider value={actions}>
      <div ref={boxRef} className="deck-sheet" data-closing={closing} role="dialog" aria-modal="true" aria-label="Player">
        <div className="deck-scrim" onClick={() => close()} aria-hidden="true" />
        <Deck
          {...deck}
          player={player}
          onExpandLyrics={deck.onExpandLyrics && (() => close(deck.onExpandLyrics))}
          onClose={() => close()}
          style={dragY && !closing ? { transform: `translateY(${dragY}px)`, animation: 'none', transition: dragRef.current ? 'none' : 'transform 260ms var(--k-ease-out)' } : undefined}
          headerProps={{
            className: 'deck-grip',
            onPointerDown: (e) => {
              if (window.innerWidth >= 768 || (e.target as HTMLElement).closest('button')) return;
              dragRef.current = { startY: e.clientY, active: false };
              e.currentTarget.setPointerCapture(e.pointerId);
            },
            onPointerMove: (e) => {
              const d = dragRef.current;
              if (!d) return;
              const dy = e.clientY - d.startY;
              if (dy > 8) d.active = true;
              if (d.active) setDragY(Math.max(0, dy));
            },
            onPointerUp: release,
            onPointerCancel: release,
          }}
        />
      </div>
    </TrackActionsContext.Provider>
  );
};
