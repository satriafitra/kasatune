/** Scrubber: click or drag to seek, arrow keys step, the tip shows the target time. Colours come from the deck. */
import React, { useRef, useState } from 'react';
import { formatTime } from '../../utils/lrcParser';
import { displayClock, useClock } from '../../utils/clock';

export const Scrubber: React.FC<{
  value: number;
  max: number;
  onSeek: (value: number) => void;
  label: string;
  /** 'time' shows m:ss, 'percent' a volume. */
  unit?: 'time' | 'percent';
}> = ({ value, max, onSeek, label, unit = 'time' }) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  const ratioAt = (clientX: number) => {
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };
  const progress = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const shown = drag ?? progress;
  const tip = drag ?? hover;
  const live = unit === 'percent'; // the volume follows the finger

  return (
    <div
      ref={boxRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
      aria-valuetext={unit === 'time' ? `${formatTime(value * 1000)} of ${formatTime(max * 1000)}` : `${Math.round(value)}%`}
      className="scrub"
      data-drag={drag !== null}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const r = ratioAt(e.clientX);
        setDrag(r);
        if (live) onSeek(r * max);
      }}
      onPointerMove={(e) => {
        const r = ratioAt(e.clientX);
        if (drag === null) return setHover(r);
        setDrag(r);
        if (live) onSeek(r * max);
      }}
      onPointerUp={(e) => {
        if (drag === null) return;
        setDrag(null);
        if (max > 0) onSeek(ratioAt(e.clientX) * max);
      }}
      onPointerCancel={() => setDrag(null)}
      onPointerLeave={() => setHover(null)}
      onKeyDown={(e) => {
        const dir = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
        if (!dir) return;
        e.preventDefault();
        e.stopPropagation();
        const step = max > 100 ? 5 : max / 20;
        onSeek(Math.max(0, Math.min(max, value + dir * step)));
      }}
    >
      <div className="scrub-line">
        <span className="scrub-fill" style={{ width: `${shown * 100}%` }} />
        <span className="scrub-dot" style={{ left: `${shown * 100}%` }} />
      </div>
      {unit === 'time' && tip !== null && max > 0 && (
        <span aria-hidden="true" className="scrub-tip" style={{ left: `${tip * 100}%` }}>
          {formatTime(tip * max * 1000)}
        </span>
      )}
    </div>
  );
};

// The only parts of the player that follow the clock
export const useSeconds = (perSecond = 1) => useClock(displayClock, (ms) => Math.floor((ms / 1000) * perSecond) / perSecond);
export const PositionScrubber: React.FC<{ durationSec: number; onSeek: (sec: number) => void }> = ({ durationSec, onSeek }) => (
  <Scrubber value={useSeconds(4)} max={durationSec} onSeek={onSeek} label="Song position" />
);
export const PositionTime: React.FC = () => <>{formatTime(useSeconds() * 1000)}</>;
