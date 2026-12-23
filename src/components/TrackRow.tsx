/** One song in a numbered list (Home charts, Explore). */
import React from 'react';
import { Heart, Play } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import { formatDuration, sizedImage } from '../utils/format';
import { TrackMenu } from './TrackMenu';

export const hideBrokenImage = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.style.display = 'none';
};

interface TrackRowProps {
  track: BackendRadioheadTrack;
  index: number;
  isActive: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  onPlay: () => void;
  onToggleLike?: () => void;
  onOpenArtist?: () => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({ track: t, index, isActive, isPlaying, isLiked, onPlay, onToggleLike, onOpenArtist }) => (
  <li
    className={`k-row group flex items-center gap-3 pl-2 pr-0.5 sm:pr-1 py-1.5 rounded-xl ${isActive ? 'bg-[var(--k-hover)]' : ''}`}
    onDoubleClick={onPlay}
  >
    <button
      type="button"
      onClick={onPlay}
      className="relative w-6 h-7 flex items-center justify-center flex-shrink-0"
      aria-label={`${isActive && isPlaying ? 'Pause' : 'Play'} ${t.title}`}
    >
      {isActive && isPlaying ? (
        <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
          {[0, 1, 2].map((b) => (
            <span key={b} className="kasatune-eq-bar w-[3px] h-full rounded-full bg-[var(--k-accent)]" style={{ animationDelay: `${b * 0.18}s` }} />
          ))}
        </span>
      ) : (
        <>
          <span className={`k-row-index absolute text-[13px] tabular-nums ${isActive ? 'text-[var(--k-accent)] font-semibold' : 'text-[var(--k-muted)]'}`}>
            {index + 1}
          </span>
          <span className="k-row-play absolute text-[var(--k-ink)]">
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          </span>
        </>
      )}
    </button>

    <button type="button" onClick={onPlay} tabIndex={-1} aria-hidden="true" className="w-11 h-11 rounded-lg overflow-hidden flex-shrink-0 bg-[var(--k-surface)]">
      <img src={sizedImage(t.coverUrl, 44)} alt="" width={44} height={44} loading="lazy" className="w-full h-full object-cover" onError={hideBrokenImage} />
    </button>

    <div className="min-w-0 flex-1">
      <button
        type="button"
        onClick={onPlay}
        className={`block max-w-full truncate text-left text-[15px] sm:text-sm font-medium leading-snug ${isActive ? 'text-[var(--k-accent)]' : 'text-[var(--k-ink)]'}`}
        title={t.title}
      >
        {t.title}
      </button>
      {onOpenArtist ? (
        <button
          type="button"
          onClick={onOpenArtist}
          className="k-link-underline block max-w-full truncate text-left mt-0.5 text-[13px] sm:text-xs leading-snug text-[var(--k-muted)] hover:text-[var(--k-ink)]"
          title={`Go to ${t.artist}`}
        >
          {t.artist}
        </button>
      ) : (
        <p className="truncate mt-0.5 text-[13px] sm:text-xs leading-snug text-[var(--k-muted)]">{t.artist}</p>
      )}
    </div>

    <div className="k-row-actions flex items-center gap-0.5 flex-shrink-0">
      {onToggleLike && (
        <button
          type="button"
          onClick={onToggleLike}
          className={`k-press k-icon-btn w-9 h-9 rounded-full items-center justify-center ${
            isLiked ? 'flex text-[var(--k-accent)]' : 'hidden sm:flex k-reveal text-[var(--k-muted)] hover:text-[var(--k-ink)]'
          }`}
          aria-label={isLiked ? `Remove ${t.title} from Liked Songs` : `Save ${t.title} to Liked Songs`}
          aria-pressed={isLiked}
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
      )}
      <span className="hidden sm:inline text-xs tabular-nums text-[var(--k-muted)] min-w-[36px] text-right pr-1">{formatDuration(t.durationMs)}</span>
      <TrackMenu track={t} />
    </div>
  </li>
);

export const TrackRowSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <>
    {Array.from({ length: count }, (_, i) => (
      <li key={i} className="flex items-center gap-3 pl-2 py-1.5" aria-hidden="true">
        <span className="w-6 h-4 rounded k-skeleton" />
        <span className="w-11 h-11 rounded-lg k-skeleton" />
        <span className="flex-1 space-y-2">
          <span className="block h-3.5 w-1/2 rounded k-skeleton" />
          <span className="block h-3 w-1/3 rounded k-skeleton" />
        </span>
      </li>
    ))}
  </>
);
