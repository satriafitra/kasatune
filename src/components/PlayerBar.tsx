/**
 * PlayerBar Component (Ultra-Slim Floating Glass Pill)
 * - Desktop: Floating pill (.kasatune-glass-dock) centered cleanly at bottom, blending into unified canvas
 * - Clicking cover/title or Lyrics/Queue opens the Slide-Over Glass Drawer or Focus Lyrics View
 * - Minimalist 28-bar scrubbable waveform + tabular elapsed duration
 * - Mobile: Compact frosted glass pill hovering cleanly over bottom typographic nav + full-screen sheet
 */

import React, { useState, useMemo } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Heart,
  Volume2,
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
  beatPulse?: number;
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

function buildWaveformPattern(seedStr: string, count = 28): number[] {
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    seed = Math.imul(seed ^ (i + 17), 1664525) + 1013904223;
    const norm = ((seed >>> 0) % 100) / 100;
    const envelope = Math.sin((i / (count - 1)) * Math.PI);
    const height = Math.round(28 + (norm * 54 + envelope * 18));
    bars.push(Math.max(24, Math.min(100, height)));
  }
  return bars;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  trackTitle,
  artistName,
  albumName,
  albumImageUrl,
  currentTimeSec,
  durationSec,
  isPlaying,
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
  beatPulse = 0,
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

  const safeDuration = durationSec > 0 ? durationSec : 238;
  const progressRatio = Math.max(0, Math.min(1, currentTimeSec / safeDuration));

  const waveBars = useMemo(
    () => buildWaveformPattern(`${trackTitle}::${artistName}`, 28),
    [trackTitle, artistName]
  );

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    onSeek(ratio * safeDuration);
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onSeek(Math.min(safeDuration, currentTimeSec + 5));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onSeek(Math.max(0, currentTimeSec - 5));
    }
  };

  return (
    <>
      {/* MOBILE: Slim Floating Glass Pill */}
      <div className="md:hidden fixed left-3 right-3 bottom-[60px] z-40 pointer-events-none">
        <div className="pointer-events-auto kasatune-glass-dock rounded-2xl overflow-hidden">
          <div className="px-2.5 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen(true)}
              aria-label={`Buka pemutar layar penuh untuk ${trackTitle}`}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-lg group"
            >
              <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 bg-[#101015]">
                {albumImageUrl && (
                  <img
                    src={albumImageUrl}
                    alt={trackTitle}
                    width={40}
                    height={40}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                    }}
                    className="w-full h-full object-cover kasatune-photo"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-[#8E8E93] truncate leading-tight">
                  {artistName}
                </p>
                <p className="text-[13px] font-semibold text-[#FAFAFA] truncate leading-tight mt-0.5">
                  {trackTitle}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1 flex-shrink-0">
              <span className="text-[10px] font-mono tabular-nums text-[#8E8E93] pr-1">
                {formatTime(currentTimeSec * 1000)}
              </span>

              <button
                type="button"
                onClick={onTogglePlay}
                className="w-10 h-10 rounded-full bg-[#FF6B35] text-[#050507] flex items-center justify-center transition-colors"
                aria-label={isPlaying ? 'Jeda lagu' : 'Putar lagu'}
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current stroke-current" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 fill-current stroke-current translate-x-0.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="w-full h-[2px] bg-white/[0.06]">
            <div
              className="h-full bg-[#FF6B35] transition-[width] duration-150"
              style={{ width: `${progressRatio * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* MOBILE: Full-Screen Now Playing Sheet */}
      {isMobileSheetOpen && (
        <div className="md:hidden fixed inset-0 z-[80] kasatune-lyrics-bg flex flex-col justify-between px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] select-none overflow-y-auto">
          <div className="fixed inset-0 kasatune-grain pointer-events-none" aria-hidden="true" />

          <div className="relative z-10 flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen(false)}
              className="w-11 h-11 rounded-full bg-white/[0.06] flex items-center justify-center text-[#FAFAFA]"
              aria-label="Tutup pemutar"
            >
              <ChevronDown className="w-5 h-5" aria-hidden="true" />
            </button>

            <p className="text-xs font-medium text-[#8E8E93] truncate">
              {albumName || artistName}
            </p>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              {onToggleQueue && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileSheetOpen(false);
                    onToggleQueue();
                  }}
                  className="w-11 h-11 rounded-full bg-white/[0.06] text-[#FAFAFA] flex items-center justify-center"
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
                className="w-11 h-11 rounded-full bg-white/[0.06] text-[#FAFAFA] flex items-center justify-center"
                aria-label="Buka lirik"
              >
                <Mic2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="relative z-10 flex-1 flex items-center justify-center py-4 min-h-0">
            <div className="group w-full max-w-[290px] aspect-square rounded-3xl overflow-hidden bg-[#101015] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
              {albumImageUrl && (
                <img
                  src={albumImageUrl}
                  alt={trackTitle}
                  width={290}
                  height={290}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover kasatune-photo"
                />
              )}
            </div>
          </div>

          <div className="relative z-10 space-y-5 pb-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-[#FAFAFA] truncate leading-tight">
                  {trackTitle}
                </h2>
                {onSelectArtist ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileSheetOpen(false);
                      onSelectArtist(artistName);
                    }}
                    className="text-sm text-[#8E8E93] hover:text-[#FF6B35] hover:underline truncate mt-0.5 block max-w-full text-left transition-colors"
                  >
                    {artistName}
                  </button>
                ) : (
                  <p className="text-sm text-[#8E8E93] truncate mt-0.5">
                    {artistName}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onToggleLike}
                className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 ${
                  isLiked ? 'text-[#FF6B35]' : 'text-[#8E8E93]'
                }`}
                aria-label="Favorit"
              >
                <Heart className={`w-5 h-5 ${isLiked ? 'fill-[#FF6B35]' : ''}`} aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2">
              <div
                role="slider"
                tabIndex={0}
                aria-label="Posisi pemutaran"
                aria-valuemin={0}
                aria-valuemax={Math.round(safeDuration)}
                aria-valuenow={Math.round(currentTimeSec)}
                onClick={handleWaveformClick}
                onKeyDown={handleSliderKeyDown}
                className="w-full h-9 flex items-center gap-[3px] cursor-pointer"
              >
                {waveBars.map((barHeight, idx) => {
                  const barRatio = (idx + 0.5) / waveBars.length;
                  const isFilled = barRatio <= progressRatio;
                  return (
                    <span
                      key={idx}
                      className={`flex-1 rounded-full transition-colors duration-150 ${
                        isFilled ? 'bg-[#FF6B35]' : 'bg-white/[0.18]'
                      }`}
                      style={{ height: `${barHeight}%` }}
                    />
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#8E8E93]">
                <span className="text-[#FAFAFA]">{formatTime(currentTimeSec * 1000)}</span>
                <span>{formatTime(safeDuration * 1000)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between px-1">
              <button
                type="button"
                onClick={onToggleShuffle}
                className={`w-11 h-11 rounded-full flex items-center justify-center ${
                  isShuffle ? 'text-[#FF6B35]' : 'text-[#8E8E93]'
                }`}
                aria-label="Acak"
              >
                <Shuffle className="w-5 h-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onPrevTrack}
                className="w-12 h-12 rounded-full flex items-center justify-center text-[#FAFAFA]"
                aria-label="Sebelumnya"
              >
                <SkipBack className="w-6 h-6 fill-current" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                className="w-16 h-16 rounded-full bg-[#FF6B35] text-[#050507] flex items-center justify-center"
                aria-label={isPlaying ? 'Jeda' : 'Putar'}
              >
                {isPlaying ? (
                  <Pause className="w-7 h-7 fill-current stroke-current" aria-hidden="true" />
                ) : (
                  <Play className="w-7 h-7 fill-current stroke-current translate-x-0.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onNextTrack}
                className="w-12 h-12 rounded-full flex items-center justify-center text-[#FAFAFA]"
                aria-label="Selanjutnya"
              >
                <SkipForward className="w-6 h-6 fill-current" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onToggleRepeat}
                className={`w-11 h-11 rounded-full flex items-center justify-center ${
                  isRepeat ? 'text-[#FF6B35]' : 'text-[#8E8E93]'
                }`}
                aria-label="Ulangi"
              >
                <Repeat className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DESKTOP: Ultra-Slim Floating Glass Pill */}
      <div className="hidden md:flex fixed left-0 right-0 bottom-4 px-4 justify-center pointer-events-none z-50 select-none">
        <footer className="pointer-events-auto kasatune-glass-dock w-full max-w-[920px] h-[56px] rounded-full px-3 lg:px-4 flex items-center justify-between gap-3 lg:gap-5">
          {/* Left: Track Trigger -> Opens Slide-Over Now Playing Drawer */}
          <div className="flex items-center gap-2 min-w-[175px] max-w-[235px]">
            <button
              type="button"
              onClick={onOpenPlayer}
              className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 bg-[#101015] group"
              title="Buka Now Playing"
              aria-label="Buka Now Playing"
            >
              {albumImageUrl && (
                <img
                  src={albumImageUrl}
                  alt={trackTitle}
                  width={36}
                  height={36}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                  className="w-full h-full object-cover kasatune-photo"
                />
              )}
            </button>

            <div className="min-w-0 flex-1 flex flex-col justify-center">
              {onSelectArtist ? (
                <button
                  type="button"
                  onClick={() => onSelectArtist(artistName)}
                  className="text-[11px] text-[#8E8E93] hover:text-[#FF6B35] hover:underline truncate leading-tight text-left max-w-full transition-colors"
                  title={`Lihat halaman album ${artistName}`}
                >
                  {artistName}
                </button>
              ) : (
                <span className="text-[11px] text-[#8E8E93] truncate leading-tight">
                  {artistName}
                </span>
              )}
              <button
                type="button"
                onClick={onOpenPlayer}
                className="text-xs font-semibold text-[#FAFAFA] hover:text-[#FF6B35] truncate leading-tight mt-0.5 text-left max-w-full transition-colors"
                title="Buka Now Playing"
              >
                {trackTitle}
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleLike}
              className={`p-1.5 rounded-full transition-colors flex-shrink-0 ${
                isLiked ? 'text-[#FF6B35]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
              aria-label="Favorit"
            >
              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#FF6B35]' : ''}`} aria-hidden="true" />
            </button>
          </div>

          {/* Center: Minimal Transport + Hairline Waveform + Elapsed Time */}
          <div className="flex-1 max-w-[430px] flex items-center gap-2.5">
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={onPrevTrack}
                className="p-1.5 rounded-full text-[#8E8E93] hover:text-[#FAFAFA] transition-colors"
                aria-label="Lagu sebelumnya"
              >
                <SkipBack className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                className="w-8 h-8 rounded-full bg-[#FF6B35] hover:bg-[#FF7A30] text-[#050507] flex items-center justify-center transition-all"
                style={
                  isPlaying && beatPulse > 0.1
                    ? { transform: `scale(${1 + beatPulse * 0.05})` }
                    : undefined
                }
                aria-label={isPlaying ? 'Jeda lagu' : 'Putar lagu'}
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current stroke-current" aria-hidden="true" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current stroke-current translate-x-0.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onNextTrack}
                className="p-1.5 rounded-full text-[#8E8E93] hover:text-[#FAFAFA] transition-colors"
                aria-label="Lagu selanjutnya"
              >
                <SkipForward className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              </button>
            </div>

            <div
              role="slider"
              tabIndex={0}
              aria-label="Posisi lagu"
              aria-valuemin={0}
              aria-valuemax={Math.round(safeDuration)}
              aria-valuenow={Math.round(currentTimeSec)}
              onClick={handleWaveformClick}
              onKeyDown={handleSliderKeyDown}
              className="flex-1 h-6 flex items-center gap-[2.5px] cursor-pointer px-1"
            >
              {waveBars.map((barHeight, idx) => {
                const barRatio = (idx + 0.5) / waveBars.length;
                const isFilled = barRatio <= progressRatio;
                return (
                  <span
                    key={idx}
                    className={`flex-1 rounded-full transition-colors duration-150 ${
                      isFilled ? 'bg-[#FF6B35]' : 'bg-white/[0.18] hover:bg-white/[0.34]'
                    }`}
                    style={{ height: `${barHeight}%` }}
                  />
                );
              })}
            </div>

            <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] min-w-[34px] text-right flex-shrink-0">
              {formatTime(currentTimeSec * 1000)}
            </span>
          </div>

          {/* Right: Essential Controls */}
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={onToggleShuffle}
              className={`p-1.5 rounded-full transition-colors ${
                isShuffle ? 'text-[#FF6B35]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
              aria-label="Acak pemutaran"
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            {onToggleQueue && (
              <button
                type="button"
                onClick={onToggleQueue}
                className={`relative p-1.5 rounded-full transition-colors ${
                  showQueue ? 'text-[#FF6B35]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
                }`}
                aria-label="Tampilkan atau sembunyikan antrian"
              >
                <ListMusic className="w-3.5 h-3.5" aria-hidden="true" />
                {queueCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#FF6B35]" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onToggleLyrics}
              className={`p-1.5 rounded-full transition-colors ${
                showLyrics ? 'text-[#FF6B35]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
              aria-label="Tampilkan atau sembunyikan lirik"
            >
              <Mic2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleRepeat}
              className={`p-1.5 rounded-full transition-colors ${
                isRepeat ? 'text-[#FF6B35]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
              aria-label="Ulangi lagu"
            >
              <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <div className="hidden lg:flex items-center gap-1.5 pl-1.5 ml-0.5 border-l border-white/[0.08]">
              <button
                type="button"
                onClick={() => onVolumeChange(volume === 0 ? 0.85 : 0)}
                className="text-[#8E8E93] hover:text-[#FAFAFA] p-1 rounded-full transition-colors"
                aria-label={volume === 0 ? 'Aktifkan suara' : 'Bisukan suara'}
              >
                {volume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#FF6B35]" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>

              <input
                type="range"
                min="0"
                max="1"
                step="0.02"
                value={volume}
                onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                aria-label="Volume"
                className="w-14 h-1 bg-white/15 rounded-full appearance-none cursor-pointer accent-[#FF6B35]"
              />
            </div>
          </div>
        </footer>
      </div>
    </>
  );
};
