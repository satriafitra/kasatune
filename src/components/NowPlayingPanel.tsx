/**
 * NowPlayingPanel Component (Slide-Over Glass Drawer)
 * Floating glass drawer opened from PlayerBar cover click or header trigger:
 * - Clean header with Queue switch & Close ("X") button
 * - True 1:1 square rounded album artwork
 * - Mini Synced Lyrics Window with textured black + warm #FF6B35 gradient & Expand trigger
 * - Clean Upcoming 2-track preview
 */

import React, { useMemo } from 'react';
import { Heart, ListMusic, Maximize2, X } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import type { AlbumColors } from '../hooks/useAlbumColor';
import { findActiveLyricIndex, type LyricLine } from '../utils/lrcParser';

interface NowPlayingPanelProps {
  activeTrack: BackendRadioheadTrack;
  colors?: AlbumColors;
  isPlaying: boolean;
  isLiked: boolean;
  onToggleLike: () => void;
  lyrics: LyricLine[];
  plainLyrics?: string | null;
  currentProgressMs: number;
  isLoadingLyrics: boolean;
  onSeekMs: (timeMs: number) => void;
  onExpandLyrics: () => void;
  onOpenQueue: () => void;
  onClose?: () => void;
  queueCount: number;
  upcomingTracks: BackendRadioheadTrack[];
  onSelectUpcomingTrack: (track: BackendRadioheadTrack) => void;
  onAddToQueue?: (track: BackendRadioheadTrack) => void;
  onSelectArtist?: (artistName: string, track?: BackendRadioheadTrack) => void;
}

export const NowPlayingPanel: React.FC<NowPlayingPanelProps> = ({
  activeTrack,
  colors,
  isLiked,
  onToggleLike,
  lyrics,
  plainLyrics,
  currentProgressMs,
  isLoadingLyrics,
  onSeekMs,
  onExpandLyrics,
  onOpenQueue,
  onClose,
  queueCount,
  upcomingTracks,
  onSelectUpcomingTrack,
  onSelectArtist,
}) => {
  const activeIndex = findActiveLyricIndex(lyrics, currentProgressMs);

  const visibleMiniLines = useMemo(() => {
    if (lyrics.length === 0) return [];
    const center = activeIndex >= 0 ? activeIndex : 0;
    const start = Math.max(0, center - 1);
    const end = Math.min(lyrics.length, start + 3);
    return lyrics.slice(start, end).map((line, i) => ({
      line,
      isCurrent: activeIndex >= 0 ? start + i === activeIndex : i === 0,
    }));
  }, [lyrics, activeIndex]);

  const formatDuration = (ms: number) => {
    if (!ms || ms <= 0) return '3:30';
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <aside
      aria-label="Sedang Diputar"
      className="w-full h-full kasatune-glass-drawer rounded-2xl flex flex-col overflow-hidden select-none"
    >
      {/* Minimal Header */}
      <div className="h-12 px-4 flex items-center justify-between flex-shrink-0 border-b border-white/[0.06]">
        <span className="text-xs font-semibold text-[#FAFAFA] tracking-tight">
          Now Playing
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenQueue}
            className="relative w-8 h-8 rounded-lg flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] transition-colors"
            title="Lihat antrian"
            aria-label="Lihat antrian"
          >
            <ListMusic className="w-4 h-4" aria-hidden="true" />
            {queueCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#FF6B35]" />
            )}
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] transition-colors"
              title="Tutup panel"
              aria-label="Tutup panel Now Playing"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 pt-3.5 pb-4 space-y-3.5 custom-scrollbar flex flex-col">
        {/* Larger True 1:1 Square Cover */}
        <div className="group relative w-full max-w-[258px] xl:max-w-[272px] aspect-square mx-auto rounded-2xl overflow-hidden bg-[#101015] flex-shrink-0 shadow-[0_14px_34px_rgba(0,0,0,0.42)]">
          <img
            src={activeTrack.coverUrl}
            alt={`${activeTrack.title} - ${activeTrack.artist}`}
            width={272}
            height={272}
            className="w-full h-full object-cover kasatune-photo"
            onError={(e) => {
              (e.currentTarget as HTMLElement).style.display = 'none';
            }}
          />
        </div>

        {/* Title + Artist + Favorite */}
        <div className="flex items-center justify-between gap-2 flex-shrink-0">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-[#FAFAFA] truncate leading-snug">
              {activeTrack.title}
            </h2>
            {onSelectArtist ? (
              <button
                type="button"
                onClick={() => onSelectArtist(activeTrack.artist, activeTrack)}
                className="text-xs text-[#8E8E93] hover:text-[#FF6B35] hover:underline truncate mt-0.5 block max-w-full text-left transition-colors"
                title={`Lihat halaman album ${activeTrack.artist}`}
              >
                {activeTrack.artist}
              </button>
            ) : (
              <p className="text-xs text-[#8E8E93] truncate mt-0.5">
                {activeTrack.artist}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleLike}
            className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
              isLiked ? 'text-[#FF6B35]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
            }`}
            aria-label={isLiked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#FF6B35]' : ''}`} aria-hidden="true" />
          </button>
        </div>

        {/* Neutral Album-Matched Matte Lyrics Window (Zero Artificial Glow) */}
        <div
          className="kasatune-on-photo relative rounded-2xl kasatune-lyrics-bg border border-white/[0.08] px-4 py-4 min-h-[195px] flex-1 flex flex-col justify-start overflow-hidden transition-colors duration-500"
          style={colors?.lyricsSurfaceBg ? { backgroundColor: colors.lyricsSurfaceBg } : undefined}
        >
          <button
            type="button"
            onClick={onExpandLyrics}
            className="absolute top-3.5 right-3.5 w-7 h-7 rounded-lg bg-white/[0.12] hover:bg-white/[0.22] text-white flex items-center justify-center transition-colors z-20"
            title="Perbesar lirik"
            aria-label="Perbesar jendela lirik"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {isLoadingLyrics && lyrics.length === 0 && !plainLyrics ? (
            <div className="relative z-10 space-y-3 pt-2 pr-8">
              <div className="h-4 w-4/5 rounded bg-white/[0.10]" />
              <div className="h-4 w-3/5 rounded bg-white/[0.07]" />
              <div className="h-4 w-2/3 rounded bg-white/[0.05]" />
            </div>
          ) : visibleMiniLines.length > 0 ? (
            <div className="relative z-10 flex flex-col gap-3 pr-8 pt-0.5">
              {visibleMiniLines.map(({ line, isCurrent }) => (
                <button
                  key={line.id}
                  type="button"
                  onClick={() => onSeekMs(line.timeMs)}
                  className={`kasatune-lyric-line kasatune-lyric-font w-full text-left block text-[20px] leading-[1.32] tracking-[-0.02em] ${
                    isCurrent
                      ? 'kasatune-lyric-active font-extrabold'
                      : 'kasatune-lyric-inactive font-bold'
                  }`}
                >
                  {line.text === '♪' ? 'Instrumental' : line.text}
                </button>
              ))}
            </div>
          ) : plainLyrics ? (
            <button
              type="button"
              onClick={onExpandLyrics}
              className="relative z-10 text-left pr-7 pt-1 kasatune-lyric-font text-sm text-white/85 line-clamp-6 leading-relaxed"
            >
              {plainLyrics}
            </button>
          ) : (
            <p className="relative z-10 text-xs text-white/65 pt-2 pr-7">
              Lirik belum tersedia untuk lagu ini.
            </p>
          )}
        </div>

        {/* Upcoming 2 Tracks */}
        {upcomingTracks.length > 0 && (
          <div className="space-y-1 pt-2 border-t border-white/[0.06] flex-shrink-0">
            {upcomingTracks.slice(0, 2).map((item, idx) => (
              <button
                key={`${item.id}-np-${idx}`}
                type="button"
                onClick={() => onSelectUpcomingTrack(item)}
                className="group w-full py-1.5 px-1 rounded-xl hover:bg-white/[0.04] flex items-center justify-between gap-2.5 text-left transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-lg overflow-hidden bg-[#141418] flex-shrink-0">
                    <img
                      src={item.coverUrl}
                      alt={item.title}
                      width={32}
                      height={32}
                      className="w-full h-full object-cover kasatune-photo"
                      onError={(e) => {
                        (e.currentTarget as HTMLElement).style.display = 'none';
                      }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#FAFAFA] truncate leading-tight">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#8E8E93] truncate mt-0.5">
                      {item.artist}
                    </p>
                  </div>
                </div>

                <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] flex-shrink-0">
                  {formatDuration(item.durationMs)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
