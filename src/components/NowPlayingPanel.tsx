/**
 * NowPlayingPanel Component (Slide-Over Glass Drawer)
 * Floating glass drawer opened on track click or PlayerBar trigger:
 * - Clean header with Queue switch & Close ("X") button
 * - Large balanced 1:1 square rounded album artwork
 * - Clickable Artist Name redirecting to Artist's Album/Discography page
 * - Full-height solid dark album-matched Mini Synced Lyrics Window filling the bottom cleanly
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
  onSelectArtist,
}) => {
  const activeIndex = findActiveLyricIndex(lyrics, currentProgressMs);

  const visibleMiniLines = useMemo(() => {
    if (lyrics.length === 0) return [];
    const center = activeIndex >= 0 ? activeIndex : 0;
    const start = Math.max(0, center - 1);
    const end = Math.min(lyrics.length, start + 7);
    return lyrics.slice(start, end).map((line, i) => ({
      line,
      isCurrent: activeIndex >= 0 ? start + i === activeIndex : i === 0,
    }));
  }, [lyrics, activeIndex]);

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

      {/* Balanced Full-Height Body (Cover + Metadata + Expanded Mini Lyrics Box) */}
      <div className="flex-1 min-h-0 px-5 pt-4 pb-5 flex flex-col gap-3.5 overflow-hidden">
        {/* Large Balanced 1:1 Square Cover */}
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

        {/* Title + Clickable Artist + Favorite */}
        <div className="flex items-center justify-between gap-2 flex-shrink-0">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-[#FAFAFA] leading-snug break-words">
              {activeTrack.title}
            </h2>
            {onSelectArtist ? (
              <button
                type="button"
                onClick={() => onSelectArtist(activeTrack.artist, activeTrack)}
                className="text-xs text-[#8E8E93] hover:text-[#FF6B35] hover:underline mt-0.5 block max-w-full text-left leading-snug break-words transition-colors"
                title={`Lihat halaman album ${activeTrack.artist}`}
              >
                {activeTrack.artist}
              </button>
            ) : (
              <p className="text-xs text-[#8E8E93] mt-0.5 leading-snug break-words">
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

        {/* Deep Solid Album-Matched Lyrics Window Filling Remaining Card Height */}
        <div
          className="kasatune-on-photo relative rounded-2xl kasatune-lyrics-bg border border-white/[0.08] px-4 pt-4 pb-3 flex-1 min-h-[160px] flex flex-col justify-start overflow-hidden transition-colors duration-500"
          style={colors?.lyricsSurfaceBg ? { backgroundColor: colors.lyricsSurfaceBg } : undefined}
        >
          <button
            type="button"
            onClick={onExpandLyrics}
            className="absolute top-3 right-3 w-7 h-7 rounded-lg bg-white/[0.12] hover:bg-white/[0.22] text-white flex items-center justify-center transition-colors z-20"
            title="Perbesar lirik"
            aria-label="Perbesar jendela lirik"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {isLoadingLyrics && lyrics.length === 0 && !plainLyrics ? (
            <div className="relative z-10 space-y-3 pt-1 pr-8">
              <div className="h-4 w-4/5 rounded bg-white/[0.10]" />
              <div className="h-4 w-3/5 rounded bg-white/[0.07]" />
              <div className="h-4 w-2/3 rounded bg-white/[0.05]" />
            </div>
          ) : visibleMiniLines.length > 0 ? (
            <div
              className="relative z-10 flex-1 flex flex-col gap-3 pr-8 pt-0.5 overflow-hidden"
              style={{
                maskImage: 'linear-gradient(to bottom, black 0%, black 80%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 80%, transparent 100%)',
              }}
            >
              {visibleMiniLines.map(({ line, isCurrent }) => (
                <button
                  key={line.id}
                  type="button"
                  onClick={() => onSeekMs(line.timeMs)}
                  className={`kasatune-lyric-line kasatune-lyric-font w-full text-left block text-[19px] leading-[1.32] tracking-[-0.02em] flex-shrink-0 ${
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
              className="relative z-10 text-left pr-8 pt-0.5 kasatune-lyric-font text-sm text-white/85 leading-relaxed overflow-hidden flex-1"
            >
              {plainLyrics}
            </button>
          ) : (
            <p className="relative z-10 text-xs text-white/65 pt-2 pr-8">
              Lirik belum tersedia untuk lagu ini.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
};
