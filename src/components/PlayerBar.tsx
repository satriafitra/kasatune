/**
 * PlayerBar
 * - Desktop: floating dock with transport, a real draggable scrubber and volume
 * - Mobile: compact mini-player plus a full-screen sheet
 * Shows a spinner ring around the play button while audio is buffering.
 */

import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Heart,
  Volume2,
  Volume1,
  VolumeX,
  Mic2,
  ListMusic,
  ChevronDown,
} from 'lucide-react';
import { formatTime } from '../utils/lrcParser';
import { displayClock, useClock } from '../utils/clock';
import type { AlbumColors } from '../hooks/useAlbumColor';
import type { BackendRadioheadTrack } from '../api/backend';
import { TrackMenu, TrackActionsContext, type TrackActions } from './TrackMenu';

type SheetTab = 'now' | 'lyrics' | 'queue';

interface PlayerBarProps {
  trackTitle: string;
  artistName: string;
  albumName?: string;
  albumImageUrl?: string;
  durationSec: number;
  isPlaying: boolean;
  isBuffering?: boolean;
  onTogglePlay: () => void;
  onNextTrack: () => void;
  onPrevTrack: () => void;
  isShuffle: boolean;
  onToggleShuffle: () => void;
  isRepeat: boolean;
  onToggleRepeat: () => void;
  volume: number;
  onVolumeChange: (vol: number) => void;
  onSeek: (seconds: number) => void;
  colors: AlbumColors;
  showLyrics: boolean;
  onToggleLyrics: () => void;
  showQueue?: boolean;
  queueCount?: number;
  onToggleQueue?: () => void;
  onOpenPlayer?: () => void;
  onSelectArtist?: (artistName: string) => void;
  isLiked?: boolean;
  onToggleLike?: () => void;
  /** Current song: powers the "⋯" menu in the mobile player sheet. */
  track?: BackendRadioheadTrack;
  /** Mobile sheet tabs (rendered inside the full-screen player). */
  lyricsSlot?: React.ReactNode;
  queueSlot?: React.ReactNode;
  /** Open the phone player sheet on load (?player=open|lyrics|queue). */
  initialSheet?: 'song' | 'lyrics' | 'queue' | null;
}

// ---------------------------------------------------------------------------
// Scrubber: click or drag to seek, hover shows the target time
// ---------------------------------------------------------------------------
const Scrubber: React.FC<{
  currentSec: number;
  durationSec: number;
  onSeek: (sec: number) => void;
  label: string;
  thick?: boolean;
  showTime?: boolean;
  /** 'light' = white on a dark tinted surface (mobile sheet) */
  tone?: 'auto' | 'light';
}> = ({ currentSec, durationSec, onSeek, label, thick = false, showTime = true, tone = 'auto' }) => {
  const light = tone === 'light';
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);

  const ratioFromEvent = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const progress = durationSec > 0 ? Math.max(0, Math.min(1, currentSec / durationSec)) : 0;
  const shown = dragRatio ?? progress;
  const tipRatio = dragRatio ?? hoverRatio;

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(durationSec)}
      aria-valuenow={Math.round(currentSec)}
      className="group/scrub relative flex-1 h-5 flex items-center cursor-pointer touch-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragRatio(ratioFromEvent(e.clientX));
      }}
      onPointerMove={(e) => {
        const r = ratioFromEvent(e.clientX);
        if (dragRatio !== null) setDragRatio(r);
        else setHoverRatio(r);
      }}
      onPointerUp={(e) => {
        if (dragRatio === null) return;
        const r = ratioFromEvent(e.clientX);
        setDragRatio(null);
        if (durationSec > 0) onSeek(r * durationSec);
      }}
      onPointerCancel={() => setDragRatio(null)}
      onPointerLeave={() => setHoverRatio(null)}
      onKeyDown={(e) => {
        const step = durationSec > 100 ? 5 : durationSec / 20;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          onSeek(Math.min(durationSec, currentSec + step));
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          onSeek(Math.max(0, currentSec - step));
        }
      }}
    >
      <div
        className={`relative w-full rounded-full overflow-hidden transition-[height] duration-200 ${light ? 'bg-white/20' : 'bg-[var(--k-track)]'} ${
          thick || dragRatio !== null ? 'h-1.5' : 'h-1 group-hover/scrub:h-1.5'
        }`}
      >
        {hoverRatio !== null && dragRatio === null && (
          <div className="absolute inset-y-0 left-0 bg-white/[0.12]" style={{ width: `${hoverRatio * 100}%` }} />
        )}
        <div
          className={`absolute inset-y-0 left-0 rounded-full transition-colors duration-200 ${light ? 'bg-white' : 'bg-[var(--k-ink)] group-hover/scrub:bg-[#FF5E2B]'}`}
          style={{ width: `${shown * 100}%` }}
        />
      </div>
      <span
        aria-hidden="true"
        className={`absolute top-1/2 w-3 h-3 -ml-1.5 -mt-1.5 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.5)] transition-transform duration-200 ${
          light ? 'bg-white' : 'bg-[var(--k-ink)]'
        } ${dragRatio !== null || (light && thick) ? 'scale-100' : 'scale-0 group-hover/scrub:scale-100'}`}
        style={{ left: `${shown * 100}%` }}
      />
      {showTime && tipRatio !== null && durationSec > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-7 -translate-x-1/2 px-1.5 py-0.5 rounded-md bg-[var(--k-ink)] text-[var(--k-canvas)] text-[10px] font-semibold tabular-nums"
          style={{ left: `${tipRatio * 100}%` }}
        >
          {formatTime(tipRatio * durationSec * 1000)}
        </span>
      )}
    </div>
  );
};

// The only parts of the player that follow the clock
const useSeconds = (perSecond = 1) => useClock(displayClock, (ms) => Math.floor((ms / 1000) * perSecond) / perSecond);
const PositionScrubber: React.FC<Omit<React.ComponentProps<typeof Scrubber>, 'currentSec'>> = (props) => (
  <Scrubber {...props} currentSec={useSeconds(4)} />
);
const PositionTime: React.FC = () => <>{formatTime(useSeconds() * 1000)}</>;
const MiniProgress: React.FC<{ durationSec: number }> = ({ durationSec }) => {
  const sec = useSeconds(4);
  return (
    <div
      className="h-full w-full bg-white origin-left transition-transform duration-200 ease-linear"
      style={{ transform: `scaleX(${durationSec > 0 ? Math.min(1, sec / durationSec) : 0})` }}
    />
  );
};

// ---------------------------------------------------------------------------
// Play button with buffering ring
// ---------------------------------------------------------------------------
const PlayButton: React.FC<{
  isPlaying: boolean;
  isBuffering: boolean;
  onClick: () => void;
  size: 'sm' | 'md' | 'lg';
  tone?: 'auto' | 'light';
}> = ({ isPlaying, isBuffering, onClick, size, tone = 'auto' }) => {
  const dims = size === 'lg' ? 'w-16 h-16' : size === 'md' ? 'w-10 h-10' : 'w-9 h-9';
  const icon = size === 'lg' ? 'w-7 h-7' : 'w-4 h-4';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`k-press relative ${dims} rounded-full hover:scale-[1.06] flex items-center justify-center flex-shrink-0 ${
        tone === 'light' ? 'bg-white text-[#111114]' : 'bg-[var(--k-ink)] text-[var(--k-canvas)]'
      }`}
      aria-label={isPlaying ? 'Pause' : 'Play'}
      aria-busy={isBuffering}
    >
      {isBuffering && (
        <svg aria-hidden="true" viewBox="0 0 40 40" className="k-buffer-ring absolute -inset-[3px] w-[calc(100%+6px)] h-[calc(100%+6px)]">
          <circle cx="20" cy="20" r="18.5" fill="none" stroke="#FF5E2B" strokeWidth="2" strokeLinecap="round" strokeDasharray="30 90" />
        </svg>
      )}
      {isPlaying ? (
        <Pause className={`${icon} fill-current stroke-current`} aria-hidden="true" />
      ) : (
        <Play className={`${icon} fill-current stroke-current translate-x-[1px]`} aria-hidden="true" />
      )}
    </button>
  );
};

const ToggleIcon: React.FC<{
  active?: boolean;
  onClick?: () => void;
  label: string;
  children: React.ReactNode;
  dot?: boolean;
  size?: string;
}> = ({ active = false, onClick, label, children, dot = false, size = 'w-8 h-8' }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-pressed={active}
    title={label}
    className={`k-press k-icon-btn relative ${size} rounded-full flex items-center justify-center ${
      active ? 'text-[#FF5E2B]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
    }`}
  >
    {children}
    {(active || dot) && (
      <span aria-hidden="true" className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#FF5E2B]" />
    )}
  </button>
);

export const PlayerBar: React.FC<PlayerBarProps> = ({
  trackTitle,
  artistName,
  albumImageUrl,
  durationSec,
  isPlaying,
  isBuffering = false,
  onTogglePlay,
  onNextTrack,
  onPrevTrack,
  isShuffle,
  onToggleShuffle,
  isRepeat,
  onToggleRepeat,
  volume,
  onVolumeChange,
  onSeek,
  colors,
  showLyrics,
  onToggleLyrics,
  showQueue = false,
  queueCount = 0,
  onToggleQueue,
  onOpenPlayer,
  onSelectArtist,
  isLiked = false,
  onToggleLike,
  track,
  lyricsSlot,
  queueSlot,
  initialSheet = null,
}) => {
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const [isSheetClosing, setIsSheetClosing] = useState(false);
  const [sheetTab, setSheetTab] = useState<SheetTab>('now');
  const [dragY, setDragY] = useState(0);
  const dragRef = useRef<{ startY: number; active: boolean; id: number } | null>(null);
  const afterCloseRef = useRef<(() => void) | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const lastVolumeRef = useRef(volume > 0 ? volume : 0.85);
  if (volume > 0) lastVolumeRef.current = volume;

  const safeDuration = durationSec > 0 ? durationSec : 0;


  const toggleMute = useCallback(() => {
    onVolumeChange(volume === 0 ? lastVolumeRef.current : 0);
  }, [onVolumeChange, volume]);

  const VolumeIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  // --- Mobile sheet open/close (Back button closes it too) -------------------
  const finishClose = useCallback(() => {
    setIsSheetClosing(true);
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setIsMobileSheetOpen(false);
      setIsSheetClosing(false);
      setDragY(0);
    }, 260);
    const after = afterCloseRef.current;
    afterCloseRef.current = null;
    after?.();
  }, []);

  const openSheet = useCallback((tab: SheetTab = 'now') => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setSheetTab(tab);
    setDragY(0);
    setIsSheetClosing(false);
    setIsMobileSheetOpen(true);
    if (!window.history.state?.kasatuneSheet) {
      window.history.pushState({ ...(window.history.state || {}), kasatuneSheet: true }, '');
    }
  }, []);

  /** Close the sheet, then run `after` (e.g. navigate) once history is settled. */
  const closeSheet = useCallback(
    (after?: () => void) => {
      afterCloseRef.current = after || null;
      if (window.history.state?.kasatuneSheet) {
        window.history.back(); // popstate below finishes the close
      } else {
        finishClose();
      }
    },
    [finishClose]
  );

  useEffect(() => {
    if (!isMobileSheetOpen) return;
    const onPop = () => {
      if (!window.history.state?.kasatuneSheet) finishClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.k-menu')) closeSheet();
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, [isMobileSheetOpen, finishClose, closeSheet]);

  useEffect(() => {
    // A reload while the sheet was open leaves its history flag behind: drop it
    if (window.history.state?.kasatuneSheet) {
      const { kasatuneSheet: _drop, ...rest } = window.history.state;
      window.history.replaceState(Object.keys(rest).length ? rest : null, '');
    }
    if (initialSheet && window.innerWidth < 768) {
      openSheet(initialSheet === 'song' ? 'now' : initialSheet);
    }
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  // Song menu inside the sheet: "Buka artis" closes the sheet first
  const baseActions = useContext(TrackActionsContext);
  const sheetActions = useMemo<TrackActions | null>(
    () =>
      baseActions && {
        ...baseActions,
        openArtist: baseActions.openArtist
          ? (name, trk) => closeSheet(() => baseActions.openArtist?.(name, trk))
          : undefined,
      },
    [baseActions, closeSheet]
  );

  // Drag the sheet header down to dismiss
  const onHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragRef.current = { startY: e.clientY, active: false, id: e.pointerId };
  };
  const onHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.startY;
    if (!d.active) {
      if (dy < 8) return;
      d.active = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDragY(Math.max(0, dy));
  };
  const onHeaderPointerUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d?.active) return;
    if (dragY > 110) closeSheet();
    else setDragY(0);
  };

  // Album-tinted surfaces (always dark, so white text stays readable)
  const [dr, dg, db] = colors.dominantColor || [22, 22, 26];
  const shade = (k: number, lift = 0) =>
    `rgb(${Math.round(dr * k + lift)}, ${Math.round(dg * k + lift)}, ${Math.round(db * k + lift)})`;
  const miniBg = shade(0.42, 10);
  const sheetBg = `linear-gradient(180deg, ${shade(0.62, 6)} 0%, ${shade(0.3, 8)} 42%, #0A0A0D 100%)`;

  const cover = (cls: string, size: number) =>
    albumImageUrl ? (
      <img
        src={albumImageUrl}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={(e) => {
          (e.currentTarget as HTMLElement).style.display = 'none';
        }}
        className={cls}
      />
    ) : null;

  const tabs: Array<{ id: SheetTab; label: string }> = [
    { id: 'now', label: 'Song' },
    ...(lyricsSlot ? [{ id: 'lyrics' as SheetTab, label: 'Lyrics' }] : []),
    ...(queueSlot ? [{ id: 'queue' as SheetTab, label: 'Queue' }] : []),
  ];
  const activeTab: SheetTab = tabs.some((t) => t.id === sheetTab) ? sheetTab : 'now';

  return (
    <>
      {/* MOBILE: mini player (floats above the bottom nav) */}
      <div
        className="md:hidden fixed inset-x-2 z-40 bottom-[calc(64px+env(safe-area-inset-bottom))] pointer-events-none"
        aria-hidden={isMobileSheetOpen}
      >
        <div
          className="kasatune-on-photo pointer-events-auto relative h-14 rounded-[14px] overflow-hidden flex items-center gap-1 pl-1.5 pr-1 shadow-[0_12px_30px_-12px_rgba(0,0,0,0.7)] transition-colors duration-500"
          style={{ backgroundColor: miniBg }}
        >
          <button
            type="button"
            onClick={() => openSheet('now')}
            aria-label={`Open player: ${trackTitle}`}
            className="flex items-center gap-3 min-w-0 flex-1 h-full text-left pl-0.5"
          >
            <div className="w-11 h-11 rounded-[9px] overflow-hidden flex-shrink-0 bg-black/30">
              {cover('w-full h-full object-cover', 44)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-white truncate leading-tight">{trackTitle}</p>
              <p className="text-[12px] text-white/65 truncate leading-tight mt-[3px]">{artistName}</p>
            </div>
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="k-press relative w-11 h-11 rounded-full flex items-center justify-center text-white flex-shrink-0"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            aria-busy={isBuffering}
          >
            {isBuffering && (
              <svg aria-hidden="true" viewBox="0 0 40 40" className="k-buffer-ring absolute inset-1 w-9 h-9">
                <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeOpacity="0.9" strokeWidth="2" strokeLinecap="round" strokeDasharray="30 90" />
              </svg>
            )}
            {isPlaying ? (
              <Pause className="w-[22px] h-[22px] fill-current stroke-current" aria-hidden="true" />
            ) : (
              <Play className="w-[22px] h-[22px] fill-current stroke-current translate-x-[1px]" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onNextTrack}
            className="k-press w-11 h-11 rounded-full flex items-center justify-center text-white flex-shrink-0"
            aria-label="Next song"
          >
            <SkipForward className="w-5 h-5 fill-current" aria-hidden="true" />
          </button>
          <div className="absolute left-2.5 right-2.5 bottom-0 h-[2px] rounded-full bg-white/[0.18] overflow-hidden" aria-hidden="true">
            <MiniProgress durationSec={safeDuration} />
          </div>
        </div>
      </div>

      {/* MOBILE: full-screen player sheet (Lagu / Lirik / Antrian) */}
      {isMobileSheetOpen && (
        <TrackActionsContext.Provider value={sheetActions}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Player"
            className={`kasatune-on-photo md:hidden fixed inset-0 z-[80] flex flex-col text-white select-none ${
              isSheetClosing ? '' : 'k-sheet'
            }`}
            style={{
              background: sheetBg,
              transform: isSheetClosing ? 'translateY(100%)' : dragY ? `translateY(${dragY}px)` : undefined,
              transition: dragRef.current?.active ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Header: drag handle, close, tabs, song menu */}
            <div
              className="flex-shrink-0 px-2 pt-[max(0.25rem,env(safe-area-inset-top))] touch-none"
              onPointerDown={onHeaderPointerDown}
              onPointerMove={onHeaderPointerMove}
              onPointerUp={onHeaderPointerUp}
              onPointerCancel={onHeaderPointerUp}
            >
              <div className="flex justify-center pt-1.5 pb-1" aria-hidden="true">
                <span className="w-9 h-1 rounded-full bg-white/25" />
              </div>
              <div className="h-12 grid grid-cols-[44px_1fr_44px] items-center">
                <button
                  type="button"
                  onClick={() => closeSheet()}
                  className="k-press w-11 h-11 rounded-full flex items-center justify-center text-white/85"
                  aria-label="Close player"
                >
                  <ChevronDown className="w-6 h-6" aria-hidden="true" />
                </button>
                <div role="tablist" aria-label="Player view" className="justify-self-center flex items-center gap-0.5 p-[3px] rounded-full bg-white/[0.1]">
                  {tabs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === t.id}
                      onClick={() => setSheetTab(t.id)}
                      className={`h-8 px-3.5 rounded-full text-[13px] font-semibold transition-colors duration-200 ${
                        activeTab === t.id ? 'bg-white text-[#111114]' : 'text-white/65'
                      }`}
                    >
                      {t.label}
                      {t.id === 'queue' && queueCount > 0 && (
                        <span className={`ml-1 tabular-nums ${activeTab === t.id ? 'text-[#111114]/55' : 'text-white/45'}`}>{queueCount}</span>
                      )}
                    </button>
                  ))}
                </div>
                <div className="w-11 h-11 flex items-center justify-center">
                  {track && <TrackMenu track={track} alwaysVisible />}
                </div>
              </div>
            </div>

            {activeTab === 'now' ? (
              <div className="flex-1 min-h-0 flex flex-col px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                {/* Artwork */}
                <div className="flex-1 min-h-0 flex items-center justify-center py-5">
                  <div
                    className={`aspect-square rounded-[18px] overflow-hidden bg-black/30 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.75)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isPlaying ? 'scale-100' : 'scale-[0.94]'
                    }`}
                    style={{ width: 'min(100%, 360px, calc(100dvh - 440px))' }}
                  >
                    {cover('w-full h-full object-cover', 360)}
                  </div>
                </div>

                {/* Title + like */}
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[22px] font-bold text-white truncate leading-tight tracking-[-0.01em]">{trackTitle}</h2>
                    <button
                      type="button"
                      onClick={() => closeSheet(() => onSelectArtist?.(artistName))}
                      className="text-[15px] text-white/65 truncate mt-1 block max-w-full text-left"
                    >
                      {artistName}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleLike}
                    aria-pressed={isLiked}
                    aria-label={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                    className={`k-press w-11 h-11 -mr-2 rounded-full flex items-center justify-center flex-shrink-0 ${
                      isLiked ? 'text-[#FF5E2B]' : 'text-white/75'
                    }`}
                  >
                    <Heart className={`w-6 h-6 ${isLiked ? 'fill-current' : ''}`} aria-hidden="true" />
                  </button>
                </div>

                {/* Scrubber */}
                <div className="mt-5">
                  <PositionScrubber durationSec={safeDuration} onSeek={onSeek} label="Playback position" thick tone="light" />
                  <div className="flex items-center justify-between text-[11px] tabular-nums text-white/55 mt-0.5">
                    <span><PositionTime /></span>
                    <span>{safeDuration > 0 ? formatTime(safeDuration * 1000) : '--:--'}</span>
                  </div>
                </div>

                {/* Transport */}
                <div className="mt-3 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={onToggleShuffle}
                    aria-pressed={isShuffle}
                    aria-label="Shuffle"
                    className={`k-press relative w-11 h-11 rounded-full flex items-center justify-center ${isShuffle ? 'text-[#FF5E2B]' : 'text-white/70'}`}
                  >
                    <Shuffle className="w-[22px] h-[22px]" aria-hidden="true" />
                    {isShuffle && <span aria-hidden="true" className="absolute bottom-1 w-1 h-1 rounded-full bg-[#FF5E2B]" />}
                  </button>
                  <button type="button" onClick={onPrevTrack} className="k-press w-14 h-14 rounded-full flex items-center justify-center text-white" aria-label="Previous">
                    <SkipBack className="w-8 h-8 fill-current" aria-hidden="true" />
                  </button>
                  <PlayButton isPlaying={isPlaying} isBuffering={isBuffering} onClick={onTogglePlay} size="lg" tone="light" />
                  <button type="button" onClick={onNextTrack} className="k-press w-14 h-14 rounded-full flex items-center justify-center text-white" aria-label="Next">
                    <SkipForward className="w-8 h-8 fill-current" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleRepeat}
                    aria-pressed={isRepeat}
                    aria-label="Repeat"
                    className={`k-press relative w-11 h-11 rounded-full flex items-center justify-center ${isRepeat ? 'text-[#FF5E2B]' : 'text-white/70'}`}
                  >
                    <Repeat className="w-[22px] h-[22px]" aria-hidden="true" />
                    {isRepeat && <span aria-hidden="true" className="absolute bottom-1 w-1 h-1 rounded-full bg-[#FF5E2B]" />}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 min-h-0 k-fade-in" key={activeTab}>
                  {activeTab === 'lyrics' ? lyricsSlot : queueSlot}
                </div>

                {/* Compact transport so lyrics/queue never lose the controls */}
                <div className="flex-shrink-0 px-5 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/[0.08] bg-black/20">
                  <PositionScrubber durationSec={safeDuration} onSeek={onSeek} label="Playback position" tone="light" showTime={false} />
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-black/30">{cover('w-full h-full object-cover', 40)}</div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-white truncate leading-tight">{trackTitle}</p>
                      <p className="text-[11px] text-white/60 truncate mt-0.5 tabular-nums">
                        <PositionTime /> / {safeDuration > 0 ? formatTime(safeDuration * 1000) : '--:--'}
                      </p>
                    </div>
                    <button type="button" onClick={onPrevTrack} className="k-press w-10 h-10 rounded-full flex items-center justify-center text-white" aria-label="Previous">
                      <SkipBack className="w-5 h-5 fill-current" aria-hidden="true" />
                    </button>
                    <PlayButton isPlaying={isPlaying} isBuffering={isBuffering} onClick={onTogglePlay} size="md" tone="light" />
                    <button type="button" onClick={onNextTrack} className="k-press w-10 h-10 rounded-full flex items-center justify-center text-white" aria-label="Next">
                      <SkipForward className="w-5 h-5 fill-current" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </TrackActionsContext.Provider>
      )}

      {/* DESKTOP: floating dock */}
      <div className="hidden md:flex fixed left-0 right-0 bottom-4 px-4 justify-center pointer-events-none z-50 select-none">
        <footer className="pointer-events-auto kasatune-glass-dock w-full max-w-[1040px] h-[64px] rounded-[20px] pl-2.5 pr-3 grid grid-cols-[minmax(170px,1fr)_minmax(300px,1.6fr)_auto] items-center gap-4">
          {/* Track */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenPlayer}
              className="group relative w-11 h-11 rounded-xl overflow-hidden flex-shrink-0 bg-[#101015]"
              title="Open Now Playing"
              aria-label="Open Now Playing"
            >
              {cover('w-full h-full object-cover kasatune-photo', 44)}
              <span className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-200 flex items-center justify-center">
                <ChevronDown className="w-4 h-4 text-white rotate-180 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300" aria-hidden="true" />
              </span>
            </button>
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={onOpenPlayer}
                className="block max-w-full truncate text-[13px] font-semibold text-[#FAFAFA] leading-tight text-left"
                title={trackTitle}
              >
                {trackTitle}
              </button>
              <button
                type="button"
                onClick={() => onSelectArtist?.(artistName)}
                className="k-link-underline block max-w-full truncate text-[11px] text-[#8E8E93] hover:text-[#FAFAFA] leading-tight mt-1 text-left"
                title={`Go to ${artistName}`}
              >
                {artistName}
              </button>
            </div>
            <ToggleIcon label={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'} active={isLiked} onClick={onToggleLike}>
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} aria-hidden="true" />
            </ToggleIcon>
          </div>

          {/* Transport + scrubber */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1 flex-shrink-0">
              <button type="button" onClick={onPrevTrack} className="k-press k-icon-btn w-8 h-8 rounded-full flex items-center justify-center text-[#FAFAFA]" aria-label="Previous song">
                <SkipBack className="w-4 h-4 fill-current" aria-hidden="true" />
              </button>
              <PlayButton isPlaying={isPlaying} isBuffering={isBuffering} onClick={onTogglePlay} size="sm" />
              <button type="button" onClick={onNextTrack} className="k-press k-icon-btn w-8 h-8 rounded-full flex items-center justify-center text-[#FAFAFA]" aria-label="Next song">
                <SkipForward className="w-4 h-4 fill-current" aria-hidden="true" />
              </button>
            </div>
            <span className="text-[11px] tabular-nums text-[#8E8E93] w-9 text-right flex-shrink-0"><PositionTime /></span>
            <PositionScrubber durationSec={safeDuration} onSeek={onSeek} label="Song position" />
            <span className="text-[11px] tabular-nums text-[#8E8E93] w-9 flex-shrink-0">
              {safeDuration > 0 ? formatTime(safeDuration * 1000) : '--:--'}
            </span>
          </div>

          {/* Secondary controls */}
          <div className="flex items-center justify-end gap-0.5">
            <ToggleIcon label="Shuffle" active={isShuffle} onClick={onToggleShuffle}>
              <Shuffle className="w-[15px] h-[15px]" aria-hidden="true" />
            </ToggleIcon>
            <ToggleIcon label="Repeat" active={isRepeat} onClick={onToggleRepeat}>
              <Repeat className="w-[15px] h-[15px]" aria-hidden="true" />
            </ToggleIcon>
            <ToggleIcon label="Lyrics" active={showLyrics} onClick={onToggleLyrics}>
              <Mic2 className="w-[15px] h-[15px]" aria-hidden="true" />
            </ToggleIcon>
            {onToggleQueue && (
              <ToggleIcon label="Queue" active={showQueue} onClick={onToggleQueue} dot={queueCount > 0}>
                <ListMusic className="w-[15px] h-[15px]" aria-hidden="true" />
              </ToggleIcon>
            )}
            <div className="hidden lg:flex items-center gap-1.5 pl-1">
              <ToggleIcon label={volume === 0 ? 'Unmute' : 'Mute'} onClick={toggleMute}>
                <VolumeIcon className="w-[15px] h-[15px]" aria-hidden="true" />
              </ToggleIcon>
              <div className="w-[84px] flex">
                <Scrubber
                  currentSec={volume * 100}
                  durationSec={100}
                  onSeek={(v) => onVolumeChange(v / 100)}
                  label="Volume"
                  showTime={false}
                />
              </div>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
};
