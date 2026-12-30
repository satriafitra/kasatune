/** One song in a list. The same row is used on every page. */
import React from 'react';
import { Heart, Pause, Play } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import { formatDuration } from '../utils/format';
import { TrackMenu } from './TrackMenu';
import { Art } from './ui/Art';

interface TrackRowProps {
  track: BackendRadioheadTrack;
  /** -1 leaves the number out. */
  index: number;
  isActive: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  onPlay: () => void;
  onToggleLike?: () => void;
  onOpenArtist?: () => void;
  /** Shows the album name when there is room. */
  showAlbum?: boolean;
  /** Set when the list is a playlist: its menu can remove the song. */
  playlistId?: string;
}

export const TrackRow: React.FC<TrackRowProps> = ({ track: t, index, isActive, isPlaying, isLiked, onPlay, onToggleLike, onOpenArtist, showAlbum = false, playlistId }) => {
  const sounding = isActive && isPlaying;
  return (
    <li className="row" data-active={isActive} aria-current={isActive ? 'true' : undefined}>
      {index >= 0 && (
        <span className="row-num" aria-hidden="true">
          {index + 1}
        </span>
      )}

      <button type="button" onClick={onPlay} className="group/play relative flex-shrink-0 rounded-[3px]" aria-label={`${sounding ? 'Pause' : 'Play'} ${t.title}`}>
        <Art src={t.coverUrl} size={48} active={isActive} playing={isPlaying} className="w-12 h-12" />
        <span
          aria-hidden="true"
          className={`absolute inset-0 flex items-center justify-center bg-black/55 text-white opacity-0 transition-opacity group-hover/play:opacity-100 group-focus-visible/play:opacity-100 ${isActive ? 'rounded-full' : 'rounded-[3px]'}`}
        >
          {sounding ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <button type="button" onClick={onPlay} tabIndex={-1} className="row-title" title={t.title}>
          {t.title}
        </button>
        {onOpenArtist ? (
          <button type="button" onClick={onOpenArtist} className="row-sub" title={`Go to ${t.artist}`}>
            {t.artist}
          </button>
        ) : (
          <span className="row-sub">{t.artist}</span>
        )}
      </div>

      {showAlbum && (
        <span className="row-album" title={t.album}>
          {t.album}
        </span>
      )}

      <div className="flex items-center flex-shrink-0">
        {onToggleLike && (
          <button
            type="button"
            onClick={onToggleLike}
            className={`icon-btn k-press row-like ${isLiked ? '' : 'reveal'}`}
            aria-label={isLiked ? `Remove ${t.title} from Liked Songs` : `Save ${t.title} to Liked Songs`}
            aria-pressed={isLiked}
          >
            <Heart className={`w-[18px] h-[18px] ${isLiked ? 'fill-current' : ''}`} aria-hidden="true" />
          </button>
        )}
        <span className="row-time">{formatDuration(t.durationMs)}</span>
        <TrackMenu track={t} playlistId={playlistId} />
      </div>
    </li>
  );
};

export const TrackRowSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <>
    {Array.from({ length: count }, (_, i) => (
      <li key={i} className="row" aria-hidden="true">
        <span className="row-num" />
        <span className="w-12 h-12 rounded-[3px] skeleton" />
        <span className="flex-1 space-y-2">
          <span className="block h-3.5 w-1/2 rounded skeleton" />
          <span className="block h-3 w-1/3 rounded skeleton" />
        </span>
      </li>
    ))}
  </>
);
