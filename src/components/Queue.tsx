/** Queue: the listener's own queue first, then what follows by itself. */
import React from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import { formatDuration } from '../utils/format';
import { TrackMenu } from './TrackMenu';
import { Art } from './ui/Art';

export interface QueueProps {
  manualQueue: BackendRadioheadTrack[];
  upcomingTracks: BackendRadioheadTrack[];
  /** What the songs after the queue are, e.g. "Similar songs". */
  upcomingLabel: string;
  isTrackCached: (track: BackendRadioheadTrack) => boolean;
  onPlayQueued: (index: number) => void;
  onRemove: (index: number) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
  onClear: () => void;
  onPlayUpcoming: (track: BackendRadioheadTrack) => void;
}

const Song: React.FC<{ track: BackendRadioheadTrack; note?: string; onPlay: () => void; children?: React.ReactNode }> = ({ track, note, onPlay, children }) => (
  <li className="row !gap-1">
    <button type="button" onClick={onPlay} className="flex items-center gap-3 min-w-0 flex-1 text-left rounded-[3px]" aria-label={`Play ${track.title} by ${track.artist}`}>
      <Art src={track.coverUrl} size={44} className="w-11 h-11" />
      <span className="min-w-0 flex-1">
        <span className="row-title">{track.title}</span>
        <span className="row-sub">
          {track.artist}
          {note}
        </span>
      </span>
    </button>
    {children}
  </li>
);

export const Queue: React.FC<QueueProps> = ({ manualQueue, upcomingTracks, upcomingLabel, isTrackCached, onPlayQueued, onRemove, onMove, onClear, onPlayUpcoming }) => (
  <section aria-label="Queue" className="h-full overflow-y-auto overflow-x-hidden px-6 pt-1 pb-6 space-y-7">
    <div>
      <div className="flex items-center justify-between gap-2 min-h-11">
        <h2 className="t-title !text-[1.1875rem]">Your queue</h2>
        {manualQueue.length > 0 && (
          <button type="button" onClick={onClear} className="link text-[13px] font-semibold py-1">
            Clear
          </button>
        )}
      </div>
      {manualQueue.length === 0 ? (
        <p className="t-note max-w-[34ch]">Nothing here. Pick “Add to queue” on any song to hear it next.</p>
      ) : (
        <ul>
          {manualQueue.map((t, i) => (
            <Song key={`${t.id}-${i}`} track={t} note={isTrackCached(t) ? ' · Ready' : ''} onPlay={() => onPlayQueued(i)}>
              <span className="queue-actions">
                <button type="button" disabled={i === 0} onClick={() => onMove(i, i - 1)} className="icon-btn k-press" aria-label={`Move ${t.title} up`}>
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                </button>
                <button type="button" disabled={i === manualQueue.length - 1} onClick={() => onMove(i, i + 1)} className="icon-btn k-press" aria-label={`Move ${t.title} down`}>
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </button>
                <TrackMenu track={t} size="sm" alwaysVisible />
                <button type="button" onClick={() => onRemove(i)} className="icon-btn k-press" aria-label={`Remove ${t.title} from the queue`}>
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </span>
            </Song>
          ))}
        </ul>
      )}
    </div>

    {upcomingTracks.length > 0 && (
      <div>
        <h2 className="t-title !text-[1.1875rem] flex items-center min-h-11">{upcomingLabel}</h2>
        <ul>
          {upcomingTracks.slice(0, 15).map((t, i) => (
            <Song key={`${t.id}-up-${i}`} track={t} onPlay={() => onPlayUpcoming(t)}>
              <span className="row-time">{formatDuration(t.durationMs)}</span>
              <TrackMenu track={t} size="sm" alwaysVisible />
            </Song>
          ))}
        </ul>
      </div>
    )}
  </section>
);
