/**
 * The record on the deck. The cover is printed on it, it turns while the song
 * sounds, and the arm shows how far the song is: drag the arm to seek.
 * Drawn in a 384 x 420 box; the record's middle is at 147,231 with radius 210.
 */
import React, { useEffect, useRef, useState } from 'react';
import { sizedImage } from '../../utils/format';
import { hideBrokenImage } from './Art';
import { useSeconds } from './Scrubber';

const PIVOT = { x: 342, y: 52 };
/** Degrees the arm turns from the first groove to the label. */
const SWEEP = 33;
const TURN_MS = 14000;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const Record: React.FC<{ cover?: string; isPlaying: boolean; className?: string; onAnimationEnd?: () => void }> = ({ cover, isPlaying, className = '', onAnimationEnd }) => {
  const faceRef = useRef<HTMLDivElement>(null);
  const spinRef = useRef<Animation | null>(null);

  useEffect(() => {
    if (!faceRef.current || reducedMotion()) return;
    const spin = faceRef.current.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: TURN_MS, iterations: Infinity });
    spin.playbackRate = 0;
    spinRef.current = spin;
    return () => {
      spin.cancel();
      spinRef.current = null;
    };
  }, []);

  // A motor: it runs up to speed, and runs out when the song stops
  useEffect(() => {
    const spin = spinRef.current;
    if (!spin) return;
    const from = spin.playbackRate;
    const to = isPlaying ? 1 : 0;
    if (from === to) return;
    const start = performance.now();
    const length = isPlaying ? 700 : 1100;
    let raf = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / length));
      spin.playbackRate = from + (to - from) * (1 - (1 - t) ** 2);
      if (t < 1) raf = requestAnimationFrame(step);
      else if (to === 0) spin.pause();
    });
    if (to === 1) spin.play();
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  return (
    <div className={`record ${className}`} onAnimationEnd={(e) => e.target === e.currentTarget && onAnimationEnd?.()}>
      <div ref={faceRef} className="record-face">
        {cover && <img src={sizedImage(cover, 600)} alt="" draggable={false} referrerPolicy="no-referrer" onError={hideBrokenImage} />}
      </div>
    </div>
  );
};

const Arm: React.FC<{ durationSec: number; onSeek: (sec: number) => void }> = ({ durationSec, onSeek }) => {
  const sec = useSeconds();
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const progress = drag ?? (durationSec > 0 ? Math.min(1, sec / durationSec) : 0);

  const ratioAt = (e: React.PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect();
    const scale = 384 / rect.width;
    const dx = (e.clientX - rect.left) * scale - PIVOT.x;
    const dy = (e.clientY - rect.top) * scale - PIVOT.y;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI - 90; // 0 = straight down
    return Math.max(0, Math.min(1, angle / SWEEP));
  };

  return (
    <svg ref={svgRef} className="arm" viewBox="0 0 384 420" aria-hidden="true">
      <circle cx={PIVOT.x} cy={PIVOT.y} r="25" fill="var(--deck-ink)" opacity="0.16" />
      <g className="arm-move" data-live={drag !== null} style={{ transform: `rotate(${progress * SWEEP}deg)` }}>
        <g stroke="var(--deck-bg)" strokeWidth="3" strokeLinejoin="round" style={{ paintOrder: 'stroke' }} fill="var(--deck-ink)">
          <rect x="332" y="10" width="20" height="30" rx="4" />
          <rect x="339.5" y="30" width="5" height="196" rx="2.5" />
          <path d="M335 214h14l-2 46a5 5 0 0 1-10 0z" />
        </g>
        <circle cx={PIVOT.x} cy="258" r="2.6" fill="var(--deck-bg)" />
        <path
          className="arm-grab"
          d="M342 90V268"
          stroke="transparent"
          strokeWidth="44"
          onPointerDown={(e) => {
            if (durationSec <= 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrag(progress);
          }}
          onPointerMove={(e) => drag !== null && setDrag(ratioAt(e))}
          onPointerUp={(e) => {
            if (drag === null) return;
            setDrag(null);
            onSeek(ratioAt(e) * durationSec);
          }}
          onPointerCancel={() => setDrag(null)}
        />
      </g>
      <circle cx={PIVOT.x} cy={PIVOT.y} r="13" fill="var(--deck-ink)" />
      <circle cx={PIVOT.x} cy={PIVOT.y} r="4.5" fill="var(--deck-bg)" />
    </svg>
  );
};

/** The record that was on the platter last, so coming back to it does not put it on again. */
let lastId = '';

export const Platter: React.FC<{ id: string; cover?: string; isPlaying: boolean; durationSec: number; onSeek: (sec: number) => void }> = ({
  id,
  cover,
  isPlaying,
  durationSec,
  onSeek,
}) => {
  const [shown, setShown] = useState({ id, cover, fresh: id !== lastId });
  const [leaving, setLeaving] = useState<{ id: string; cover?: string } | null>(null);
  if (shown.id !== id) {
    setLeaving({ id: shown.id, cover: shown.cover });
    setShown({ id, cover, fresh: true });
  } else if (shown.cover !== cover) {
    setShown({ ...shown, cover });
  }
  useEffect(() => {
    lastId = id;
  }, [id]);

  return (
    <div className="platter">
      <div className="platter-inner">
        {leaving && leaving.id !== shown.id && <Record key={`out-${leaving.id}`} cover={leaving.cover} isPlaying={false} className="record-out" onAnimationEnd={() => setLeaving(null)} />}
        <Record key={shown.id} cover={shown.cover} isPlaying={isPlaying} className={shown.fresh ? 'record-in' : ''} />
        <Arm durationSec={durationSec} onSeek={onSeek} />
      </div>
    </div>
  );
};
