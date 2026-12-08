/**
 * PlayerBar
 * - Desktop: floating dock with transport, a real draggable scrubber and volume
 * - Mobile: compact mini-player plus a full-screen sheet
 * Shows a spinner ring around the play button while audio is buffering.
 */

import React, { useCallback, useRef, useState } from 'react';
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
import type { AlbumColors } from '../hooks/useAlbumColor';

interface PlayerBarProps {
  trackTitle: string;
  artistName: string;
  albumName?: string;
  albumImageUrl?: string;
  currentTimeSec: number;
  durationSec: number;
  bpm: number;
  mood: string;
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
}> = ({ currentSec, durationSec, onSeek, label, thick = false, showTime = true }) => {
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
        className={`relative w-full rounded-full bg-[var(--k-track)] overflow-hidden transition-[height] duration-200 ${
          thick || dragRatio !== null ? 'h-1.5' : 'h-1 group-hover/scrub:h-1.5'
        }`}
      >
        {hoverRatio !== null && dragRatio === null && (
          <div className="absolute inset-y-0 left-0 bg-white/[0.12]" style={{ width: `${hoverRatio * 100}%` }} />
        )}
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-[var(--k-ink)] group-hover/scrub:bg-[#FF6B35] transition-colors duration-200"
          style={{ width: `${shown * 100}%` }}
        />
      </div>
      <span
        aria-hidden="true"
        className={`absolute top-1/2 w-3 h-3 -ml-1.5 -mt-1.5 rounded-full bg-[var(--k-ink)] shadow-[0_2px_8px_rgba(0,0,0,0.5)] transition-transform duration-200 ${
          dragRatio !== null ? 'scale-100' : 'scale-0 group-hover/scrub:scale-100'
        }`}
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

// ---------------------------------------------------------------------------
// Play button with buffering ring
// ---------------------------------------------------------------------------
const PlayButton: React.FC<{
  isPlaying: boolean;
  isBuffering: boolean;
  onClick: () => void;
  size: 'sm' | 'md' | 'lg';
}> = ({ isPlaying, isBuffering, onClick, size }) => {
  const dims = size === 'lg' ? 'w-16 h-16' : size === 'md' ? 'w-10 h-10' : 'w-9 h-9';
  const icon = size === 'lg' ? 'w-7 h-7' : 'w-4 h-4';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`k-press relative ${dims} rounded-full bg-[var(--k-ink)] text-[var(--k-canvas)] hover:scale-[1.06] flex items-center justify-center flex-shrink-0`}
      aria-label={isPlaying ? 'Jeda' : 'Putar'}
      aria-busy={isBuffering}
    >
      {isBuffering && (
        <svg aria-hidden="true" viewBox="0 0 40 40" className="k-buffer-ring absolute -inset-[3px] w-[calc(100%+6px)] h-[calc(100%+6px)]">
          <circle cx="20" cy="20" r="18.5" fill="none" stroke="#FF6B35" strokeWidth="2" strokeLinecap="round" strokeDasharray="30 90" />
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
      active ? 'text-[#FF6B35]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
    }`}
  >
    {children}
    {(active || dot) && (
      <span aria-hidden="true" className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#FF6B35]" />
    )}
  </button>
);

export const PlayerBar: React.FC<PlayerBarProps> = ({
  trackTitle,
  artistName,
  albumName,
  albumImageUrl,
  currentTimeSec,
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
  showLyrics,
  onToggleLyrics,
  showQueue = false,
  queueCount = 0,
  onToggleQueue,
  onOpenPlayer,
  onSelectArtist,
  isLiked = false,
  onToggleLike,
}) => {
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const lastVolumeRef = useRef(volume > 0 ? volume : 0.85);
  if (volume > 0) lastVolumeRef.current = volume;

  const safeDuration = durationSec > 0 ? durationSec : 0;
  const progressRatio = safeDuration > 0 ? Math.max(0, Math.min(1, currentTimeSec / safeDuration)) : 0;

  const toggleMute = useCallback(() => {
    onVolumeChange(volume === 0 ? lastVolumeRef.current : 0);
  }, [onVolumeChange, volume]);

  const VolumeIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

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

  return (
    <>
      {/* MOBILE: mini player */}
      <div className="md:hidden fixed left-3 right-3 bottom-[60px] z-40 pointer-events-none">
        <div className="pointer-events-auto kasatune-glass-dock rounded-2xl overflow-hidden">
          <div className="px-2.5 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen(true)}
              aria-label={`Buka pemutar untuk ${trackTitle}`}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-lg"
            >
              <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-[#101015]">
                {cover('w-full h-full object-cover', 40)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[#FAFAFA] truncate leading-tight">{trackTitle}</p>
                <p className="text-[11px] text-[#8E8E93] truncate leading-tight mt-0.5">{artistName}</p>
              </div>
            </button>
            <div className="flex items-center gap-1 flex-shrink-0">
              <ToggleIcon label={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'} active={isLiked} onClick={onToggleLike} size="w-10 h-10">
                <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} aria-hidden="true" />
              </ToggleIcon>
              <PlayButton isPlaying={isPlaying} isBuffering={isBuffering} onClick={onTogglePlay} size="md" />
            </div>
          </div>
          <div className="w-full h-[2px] bg-white/[0.06]">
            <div className="h-full bg-[#FF6B35] transition-[width] duration-200 ease-linear" style={{ width: `${progressRatio * 100}%` }} />
          </div>
        </div>
      </div>

      {/* MOBILE: full-screen sheet */}
      {isMobileSheetOpen && (
        <div className="md:hidden fixed inset-0 z-[80] kasatune-lyrics-bg flex flex-col justify-between px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] select-none overflow-y-auto k-page-in">
          <div className="relative z-10 flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen(false)}
              className="k-press w-11 h-11 rounded-full bg-white/[0.06] flex items-center justify-center text-[#FAFAFA]"
              aria-label="Tutup pemutar"
            >
              <ChevronDown className="w-5 h-5" aria-hidden="true" />
            </button>
            <p className="text-xs font-medium text-[#8E8E93] truncate">{albumName || artistName}</p>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {onToggleQueue && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileSheetOpen(false);
                    onToggleQueue();
                  }}
                  className="k-press w-11 h-11 rounded-full bg-white/[0.06] text-[#FAFAFA] flex items-center justify-center"
                  aria-label="Buka antrian"
                >
                  <ListMusic className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsMobileSheetOpen(false);
                  onToggleLyrics();
                }}
                className="k-press w-11 h-11 rounded-full bg-white/[0.06] text-[#FAFAFA] flex items-center justify-center"
                aria-label="Buka lirik"
              >
                <Mic2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="relative z-10 flex-1 flex items-center justify-center py-6 min-h-0">
            <div
              className={`w-full max-w-[300px] aspect-square rounded-3xl overflow-hidden bg-[#101015] shadow-[0_24px_60px_rgba(0,0,0,0.65)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isPlaying ? 'scale-100' : 'scale-[0.92]'
              }`}
            >
              {cover('w-full h-full object-cover', 300)}
            </div>
          </div>

          <div className="relative z-10 space-y-5 pb-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-[#FAFAFA] truncate leading-tight">{trackTitle}</h2>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileSheetOpen(false);
                    onSelectArtist?.(artistName);
                  }}
                  className="text-sm text-[#8E8E93] truncate mt-0.5 block max-w-full text-left"
                >
                  {artistName}
                </button>
              </div>
              <ToggleIcon label="Favorit" active={isLiked} onClick={onToggleLike} size="w-11 h-11">
                <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} aria-hidden="true" />
              </ToggleIcon>
            </div>

            <div className="space-y-2">
              <Scrubber currentSec={currentTimeSec} durationSec={safeDuration} onSeek={onSeek} label="Posisi pemutaran" thick />
              <div className="flex items-center justify-between text-xs tabular-nums text-[#8E8E93]">
                <span className="text-[#FAFAFA]">{formatTime(currentTimeSec * 1000)}</span>
                <span>{safeDuration > 0 ? formatTime(safeDuration * 1000) : '--:--'}</span>
              </div>
            </div>

            <div className="flex items-center justify-between px-1">
              <ToggleIcon label="Acak" active={isShuffle} onClick={onToggleShuffle} size="w-11 h-11">
                <Shuffle className="w-5 h-5" aria-hidden="true" />
              </ToggleIcon>
              <button type="button" onClick={onPrevTrack} className="k-press w-12 h-12 rounded-full flex items-center justify-center text-[#FAFAFA]" aria-label="Sebelumnya">
                <SkipBack className="w-6 h-6 fill-current" aria-hidden="true" />
              </button>
              <PlayButton isPlaying={isPlaying} isBuffering={isBuffering} onClick={onTogglePlay} size="lg" />
              <button type="button" onClick={onNextTrack} className="k-press w-12 h-12 rounded-full flex items-center justify-center text-[#FAFAFA]" aria-label="Selanjutnya">
                <SkipForward className="w-6 h-6 fill-current" aria-hidden="true" />
              </button>
              <ToggleIcon label="Ulangi" active={isRepeat} onClick={onToggleRepeat} size="w-11 h-11">
                <Repeat className="w-5 h-5" aria-hidden="true" />
              </ToggleIcon>
            </div>
          </div>
        </div>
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
              title="Buka Now Playing"
              aria-label="Buka Now Playing"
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
                title={`Buka halaman ${artistName}`}
              >
                {artistName}
              </button>
            </div>
            <ToggleIcon label={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'} active={isLiked} onClick={onToggleLike}>
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} aria-hidden="true" />
            </ToggleIcon>
          </div>

          {/* Transport + scrubber */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1 flex-shrink-0">
              <button type="button" onClick={onPrevTrack} className="k-press k-icon-btn w-8 h-8 rounded-full flex items-center justify-center text-[#FAFAFA]" aria-label="Lagu sebelumnya">
                <SkipBack className="w-4 h-4 fill-current" aria-hidden="true" />
              </button>
              <PlayButton isPlaying={isPlaying} isBuffering={isBuffering} onClick={onTogglePlay} size="sm" />
              <button type="button" onClick={onNextTrack} className="k-press k-icon-btn w-8 h-8 rounded-full flex items-center justify-center text-[#FAFAFA]" aria-label="Lagu selanjutnya">
                <SkipForward className="w-4 h-4 fill-current" aria-hidden="true" />
              </button>
            </div>
            <span className="text-[11px] tabular-nums text-[#8E8E93] w-9 text-right flex-shrink-0">{formatTime(currentTimeSec * 1000)}</span>
            <Scrubber currentSec={currentTimeSec} durationSec={safeDuration} onSeek={onSeek} label="Posisi lagu" />
            <span className="text-[11px] tabular-nums text-[#8E8E93] w-9 flex-shrink-0">
              {safeDuration > 0 ? formatTime(safeDuration * 1000) : '--:--'}
            </span>
          </div>

          {/* Secondary controls */}
          <div className="flex items-center justify-end gap-0.5">
            <ToggleIcon label="Acak" active={isShuffle} onClick={onToggleShuffle}>
              <Shuffle className="w-[15px] h-[15px]" aria-hidden="true" />
            </ToggleIcon>
            <ToggleIcon label="Ulangi" active={isRepeat} onClick={onToggleRepeat}>
              <Repeat className="w-[15px] h-[15px]" aria-hidden="true" />
            </ToggleIcon>
            <ToggleIcon label="Lirik" active={showLyrics} onClick={onToggleLyrics}>
              <Mic2 className="w-[15px] h-[15px]" aria-hidden="true" />
            </ToggleIcon>
            {onToggleQueue && (
              <ToggleIcon label="Antrian" active={showQueue} onClick={onToggleQueue} dot={queueCount > 0}>
                <ListMusic className="w-[15px] h-[15px]" aria-hidden="true" />
              </ToggleIcon>
            )}
            <div className="hidden lg:flex items-center gap-1.5 pl-1">
              <ToggleIcon label={volume === 0 ? 'Aktifkan suara' : 'Bisukan'} onClick={toggleMute}>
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
