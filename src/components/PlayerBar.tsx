/**
 * PlayerBar Component
 * Floating dark frosted glass capsule dock inspired by Kasatune DESIGN.md:
 * - Desktop (>= md): Centered/anchored floating glass capsule (.kasatune-glass-dock) featuring
 *   cover art + artist/title stack, orange Play/Pause circle, scrubbable multi-bar waveform,
 *   real-time duration readout, and queue/lyrics/volume controls.
 * - Mobile (< md): Floating frosted glass mini-capsule + Full-Screen Now Playing Sheet with 44px+ tap targets.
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
  isLiked?: boolean;
  onToggleLike?: () => void;
}

function buildWaveformPattern(seedStr: string, count = 34): number[] {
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
  isLiked = false,
  onToggleLike,
}) => {
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);

  const safeDuration = durationSec > 0 ? durationSec : 238;
  const progressRatio = Math.max(0, Math.min(1, currentTimeSec / safeDuration));

  const waveBars = useMemo(
    () => buildWaveformPattern(`${trackTitle}::${artistName}`, 34),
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
      {/* MOBILE: Floating Glass Mini-Player hovering above bottom nav */}
      <div className="md:hidden fixed left-3 right-3 bottom-[64px] z-40 pointer-events-none">
        <div className="pointer-events-auto kasatune-glass-dock rounded-2xl overflow-hidden">
          <div className="px-2.5 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen(true)}
              aria-label={`Buka pemutar layar penuh untuk ${trackTitle}`}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-lg group"
            >
              <div className="w-11 h-11 rounded-lg overflow-hidden flex-shrink-0 bg-[#0D0D0F] border border-white/[0.1] relative">
                {albumImageUrl && (
                  <img
                    src={albumImageUrl}
                    alt={trackTitle}
                    width={44}
                    height={44}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                    }}
                    className="w-full h-full object-cover block kasatune-photo"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-[#A69B8F] truncate leading-tight">
                  {artistName}
                </p>
                <p className="text-[13px] font-semibold text-[#F5EBDD] truncate leading-tight mt-0.5">
                  {trackTitle}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1 flex-shrink-0">
              <span className="text-[10px] font-mono tabular-nums text-[#A69B8F] pr-1">
                {formatTime(currentTimeSec * 1000)}
              </span>

              <button
                type="button"
                onClick={onToggleLike}
                className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors ${
                  isLiked ? 'text-[#CE7F20]' : 'text-[#A69B8F] hover:text-[#F5EBDD]'
                }`}
                aria-label={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
              >
                <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#CE7F20]' : ''}`} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                className="w-11 h-11 rounded-full bg-[#CE7F20] hover:bg-[#E08E2B] text-[#060607] flex items-center justify-center transition-colors"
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

          <div className="w-full h-[2.5px] bg-white/[0.08]">
            <div
              className="h-full bg-[#CE7F20] transition-[width] duration-150"
              style={{ width: `${progressRatio * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* MOBILE: Full-Screen Dark Obsidian Now Playing Sheet with Amber Bloom */}
      {isMobileSheetOpen && (
        <div className="md:hidden fixed inset-0 z-[80] bg-[#060607] kasatune-amber-bloom flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] select-none overflow-y-auto">
          {/* Sheet Top Bar */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen(false)}
              className="w-11 h-11 rounded-xl bg-[#111114] border border-white/[0.09] flex items-center justify-center text-[#F5EBDD] hover:border-[#CE7F20]/40"
              aria-label="Tutup pemutar layar penuh"
            >
              <ChevronDown className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#CE7F20] font-semibold">
                Sedang Diputar
              </p>
              <p className="text-xs font-medium text-[#F5EBDD] truncate mt-0.5">
                {albumName || artistName}
              </p>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              {onToggleQueue && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileSheetOpen(false);
                    onToggleQueue();
                  }}
                  className="h-11 px-3 rounded-xl bg-[#111114] border border-white/[0.09] text-xs font-medium text-[#F5EBDD] flex items-center gap-1.5"
                  aria-label="Buka antrian"
                >
                  <ListMusic className="w-4 h-4 text-[#CE7F20]" aria-hidden="true" />
                  {queueCount > 0 && <span className="text-[11px] font-mono">{queueCount}</span>}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsMobileSheetOpen(false);
                  onToggleLyrics();
                }}
                className="h-11 px-3 rounded-xl bg-[#111114] border border-white/[0.09] text-xs font-medium text-[#F5EBDD] flex items-center gap-1.5"
                aria-label="Buka lirik"
              >
                <Mic2 className="w-4 h-4 text-[#CE7F20]" aria-hidden="true" />
                <span>Lirik</span>
              </button>
            </div>
          </div>

          {/* Centered Large Artwork with subtle hover zoom */}
          <div className="flex-1 flex items-center justify-center py-4 min-h-0">
            <div className="group w-full max-w-[300px] max-h-[38dvh] aspect-square rounded-2xl overflow-hidden bg-[#111114] border border-white/[0.1] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
              {albumImageUrl && (
                <img
                  src={albumImageUrl}
                  alt={trackTitle}
                  width={300}
                  height={300}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover block kasatune-photo"
                />
              )}
            </div>
          </div>

          {/* Track Meta + Waveform Scrubber + Controls */}
          <div className="space-y-5 pb-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-[#F5EBDD] truncate leading-tight">
                  {trackTitle}
                </h2>
                <p className="text-sm text-[#A69B8F] truncate mt-0.5">
                  {artistName}
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleLike}
                className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  isLiked ? 'text-[#CE7F20]' : 'text-[#A69B8F] hover:text-[#F5EBDD]'
                }`}
                aria-label="Simpan ke favorit"
              >
                <Heart className={`w-6 h-6 ${isLiked ? 'fill-[#CE7F20]' : ''}`} aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2">
              <div
                role="slider"
                tabIndex={0}
                aria-label="Posisi pemutaran lagu"
                aria-valuemin={0}
                aria-valuemax={Math.round(safeDuration)}
                aria-valuenow={Math.round(currentTimeSec)}
                onClick={handleWaveformClick}
                onKeyDown={handleSliderKeyDown}
                className="w-full h-10 flex items-center gap-[3px] cursor-pointer py-1"
              >
                {waveBars.map((barHeight, idx) => {
                  const barRatio = (idx + 0.5) / waveBars.length;
                  const isFilled = barRatio <= progressRatio;
                  return (
                    <span
                      key={idx}
                      className={`flex-1 rounded-full transition-colors duration-150 ${
                        isFilled ? 'bg-[#CE7F20]' : 'bg-white/[0.18]'
                      }`}
                      style={{ height: `${barHeight}%` }}
                    />
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#847A70]">
                <span className="text-[#F5EBDD]">{formatTime(currentTimeSec * 1000)}</span>
                <span>{formatTime(safeDuration * 1000)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between px-1">
              <button
                type="button"
                onClick={onToggleShuffle}
                className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                  isShuffle ? 'text-[#CE7F20] bg-[#CE7F20]/15' : 'text-[#A69B8F]'
                }`}
                aria-label="Acak pemutaran"
              >
                <Shuffle className="w-5 h-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onPrevTrack}
                className="w-12 h-12 rounded-xl flex items-center justify-center text-[#F5EBDD]"
                aria-label="Lagu sebelumnya"
              >
                <SkipBack className="w-7 h-7 fill-current" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                className="w-16 h-16 rounded-full bg-[#CE7F20] hover:bg-[#E08E2B] text-[#060607] flex items-center justify-center shadow-[0_0_24px_rgba(206,127,32,0.38)]"
                aria-label={isPlaying ? 'Jeda lagu' : 'Putar lagu'}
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
                className="w-12 h-12 rounded-xl flex items-center justify-center text-[#F5EBDD]"
                aria-label="Lagu selanjutnya"
              >
                <SkipForward className="w-7 h-7 fill-current" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onToggleRepeat}
                className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                  isRepeat ? 'text-[#CE7F20] bg-[#CE7F20]/15' : 'text-[#A69B8F]'
                }`}
                aria-label="Ulangi lagu"
              >
                <Repeat className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DESKTOP (>= md): Floating Frosted Glass Capsule Waveform Dock (Single-Focus Glass Surface, R-10) */}
      <div className="hidden md:flex fixed left-0 right-0 bottom-3.5 px-4 justify-center pointer-events-none z-50 select-none">
        <footer className="pointer-events-auto kasatune-glass-dock w-full max-w-[1040px] h-[64px] rounded-full px-3.5 lg:px-5 flex items-center justify-between gap-3 lg:gap-5">
          {/* Left: Compact Cover + Artist Top Line + Title Bottom Line */}
          <div className="flex items-center gap-2.5 min-w-[175px] max-w-[235px]">
            <button
              type="button"
              onClick={onOpenPlayer}
              className="group flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-full pr-1"
              title="Kembali ke panggung pemutar"
            >
              <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 bg-[#0D0D0F] border border-white/[0.1]">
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
                    className="w-full h-full object-cover block kasatune-photo"
                  />
                )}
              </div>
              <div className="min-w-0 flex flex-col justify-center">
                <span className="text-[11px] text-[#A69B8F] truncate leading-tight">
                  {artistName}
                </span>
                <span className="text-[13px] font-semibold text-[#F5EBDD] truncate leading-tight mt-0.5">
                  {trackTitle}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleLike}
              className={`p-1.5 rounded-full transition-colors flex-shrink-0 ${
                isLiked
                  ? 'text-[#CE7F20]'
                  : 'text-[#847A70] hover:text-[#F5EBDD]'
              }`}
              title={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
              aria-label={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
            >
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#CE7F20]' : ''}`} aria-hidden="true" />
            </button>
          </div>

          {/* Center: Transport + Scrubbable Waveform Bar + Elapsed Duration */}
          <div className="flex-1 max-w-[490px] flex items-center gap-3">
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={onPrevTrack}
                className="p-1.5 rounded-full text-[#F5EBDD]/80 hover:text-[#F5EBDD] hover:bg-white/[0.06] transition-colors"
                title="Lagu sebelumnya"
                aria-label="Lagu sebelumnya"
              >
                <SkipBack className="w-4 h-4 fill-current" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                className="w-9 h-9 rounded-full bg-[#CE7F20] hover:bg-[#E08E2B] text-[#060607] flex items-center justify-center transition-all shadow-[0_0_20px_rgba(206,127,32,0.38)]"
                style={
                  isPlaying && beatPulse > 0.1
                    ? { transform: `scale(${1 + beatPulse * 0.05})` }
                    : undefined
                }
                title={isPlaying ? 'Jeda (Spasi)' : 'Putar (Spasi)'}
                aria-label={isPlaying ? 'Jeda lagu' : 'Putar lagu'}
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current stroke-current" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 fill-current stroke-current translate-x-0.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onNextTrack}
                className="p-1.5 rounded-full text-[#F5EBDD]/80 hover:text-[#F5EBDD] hover:bg-white/[0.06] transition-colors"
                title="Lagu selanjutnya"
                aria-label="Lagu selanjutnya"
              >
                <SkipForward className="w-4 h-4 fill-current" aria-hidden="true" />
              </button>
            </div>

            {/* Waveform Scrubber (Matching Reference #2) */}
            <div
              role="slider"
              tabIndex={0}
              aria-label="Posisi lagu"
              aria-valuemin={0}
              aria-valuemax={Math.round(safeDuration)}
              aria-valuenow={Math.round(currentTimeSec)}
              onClick={handleWaveformClick}
              onKeyDown={handleSliderKeyDown}
              className="flex-1 h-7 flex items-center gap-[2.5px] cursor-pointer px-1"
              title="Klik garis gelombang untuk melompat ke bagian lagu"
            >
              {waveBars.map((barHeight, idx) => {
                const barRatio = (idx + 0.5) / waveBars.length;
                const isFilled = barRatio <= progressRatio;
                return (
                  <span
                    key={idx}
                    className={`flex-1 rounded-full transition-colors duration-150 ${
                      isFilled
                        ? 'bg-[#E5922E]'
                        : 'bg-white/[0.22] hover:bg-white/[0.38]'
                    }`}
                    style={{ height: `${barHeight}%` }}
                  />
                );
              })}
            </div>

            <div className="text-[11px] font-mono tabular-nums text-[#F5EBDD] min-w-[38px] text-right flex-shrink-0">
              {formatTime(currentTimeSec * 1000)}
            </div>
          </div>

          {/* Right: Shuffle, Queue, Lyrics, Repeat & Compact Volume */}
          <div className="flex items-center gap-1 lg:gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={onToggleShuffle}
              className={`p-2 rounded-full transition-colors ${
                isShuffle
                  ? 'text-[#CE7F20] bg-[#CE7F20]/15'
                  : 'text-[#A69B8F] hover:text-[#F5EBDD] hover:bg-white/[0.06]'
              }`}
              title="Acak"
              aria-label="Acak pemutaran"
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            {onToggleQueue && (
              <button
                type="button"
                onClick={onToggleQueue}
                className={`relative p-2 rounded-full transition-colors ${
                  showQueue
                    ? 'text-[#CE7F20] bg-[#CE7F20]/15'
                    : 'text-[#A69B8F] hover:text-[#F5EBDD] hover:bg-white/[0.06]'
                }`}
                title="Antrian Lagu"
                aria-label="Tampilkan atau sembunyikan antrian"
              >
                <ListMusic className="w-3.5 h-3.5" aria-hidden="true" />
                {queueCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#CE7F20] text-[#060607] text-[9px] font-bold flex items-center justify-center leading-none">
                    {queueCount > 9 ? '9+' : queueCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onToggleLyrics}
              className={`p-2 rounded-full transition-colors ${
                showLyrics
                  ? 'text-[#CE7F20] bg-[#CE7F20]/15'
                  : 'text-[#A69B8F] hover:text-[#F5EBDD] hover:bg-white/[0.06]'
              }`}
              title="Lirik Tersinkron"
              aria-label="Tampilkan atau sembunyikan lirik"
            >
              <Mic2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleRepeat}
              className={`p-2 rounded-full transition-colors ${
                isRepeat
                  ? 'text-[#CE7F20] bg-[#CE7F20]/15'
                  : 'text-[#A69B8F] hover:text-[#F5EBDD] hover:bg-white/[0.06]'
              }`}
              title="Ulangi Lagu"
              aria-label="Ulangi lagu"
            >
              <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <div className="hidden lg:flex items-center gap-1.5 pl-1.5 ml-0.5 border-l border-white/[0.1]">
              <button
                type="button"
                onClick={() => onVolumeChange(volume === 0 ? 0.85 : 0)}
                className="text-[#A69B8F] hover:text-[#F5EBDD] p-1 rounded-full transition-colors"
                title={volume === 0 ? 'Unmute' : 'Mute'}
                aria-label={volume === 0 ? 'Aktifkan suara' : 'Bisukan suara'}
              >
                {volume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#CE7F20]" aria-hidden="true" />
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
                className="w-16 h-1 bg-white/20 rounded-full appearance-none cursor-pointer accent-[#CE7F20]"
              />
            </div>
          </div>
        </footer>
      </div>
    </>
  );
};
