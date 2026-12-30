/**
 * A section whose items run off to the side: records on a shelf, artists, spines.
 * The arrows beside the title move one screen at a time; the bar under the
 * records shows where you are and can be dragged. Both step aside when everything fits.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

const ROW = { shelf: 'shelf', artists: 'disc-row', spines: 'spines' } as const;

export const SlideSection: React.FC<{
  title: string;
  note?: string;
  action?: React.ReactNode;
  kind?: keyof typeof ROW;
  size?: 's';
  children: React.ReactNode;
}> = ({ title, note, action, kind = 'shelf', size, children }) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const grabRef = useRef<number | null>(null);
  // 'fits', or which ends are still reachable
  const [reach, setReach] = useState({ prev: false, next: false });
  const moves = reach.prev || reach.next;

  const measure = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const room = row.scrollWidth - row.clientWidth;
    const prev = room > 2 && row.scrollLeft > 2;
    const next = room > 2 && row.scrollLeft < room - 2;
    setReach((r) => (r.prev === prev && r.next === next ? r : { prev, next }));
    const share = row.clientWidth / row.scrollWidth;
    barRef.current?.style.setProperty('--share', String(share));
    barRef.current?.style.setProperty('--at', String(room > 0 ? (row.scrollLeft / room) * (1 - share) : 0));
  }, []);

  useEffect(measure); // items can change with every render
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    row.addEventListener('scroll', measure, { passive: true });
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', measure);
    };
  }, [measure]);

  const step = (direction: 1 | -1) => {
    const row = rowRef.current!;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollBy({ left: direction * row.clientWidth * 0.85, behavior: calm ? 'auto' : 'smooth' });
  };

  /** Puts the grabbed point of the thumb under the pointer. */
  const dragTo = (clientX: number) => {
    const row = rowRef.current!;
    const bar = barRef.current!.getBoundingClientRect();
    const share = row.clientWidth / row.scrollWidth;
    const at = (clientX - bar.left - grabRef.current!) / bar.width;
    row.scrollLeft = (at / (1 - share)) * (row.scrollWidth - row.clientWidth);
  };
  const release = () => {
    grabRef.current = null;
    rowRef.current!.style.scrollSnapType = '';
  };

  return (
    <section aria-label={title} className="k-section">
      <div className="k-section-head">
        <div className="min-w-0">
          <h2 className="t-title">{title}</h2>
          {note && <p className="t-note mt-1">{note}</p>}
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          {action}
          {moves && (
            <div className="slide-arrows">
              <button type="button" onClick={() => step(-1)} disabled={!reach.prev} className="icon-btn k-press" aria-label={`${title}: back`} title="Back">
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => step(1)} disabled={!reach.next} className="icon-btn k-press" aria-label={`${title}: more`} title="More">
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="slide" data-kind={kind} data-size={size}>
        <div ref={rowRef} className={`${ROW[kind]} no-bar`}>
          {children}
        </div>
        {kind !== 'artists' && (
          <div
            ref={barRef}
            className="slide-bar"
            data-moves={moves}
            aria-hidden="true"
            onPointerDown={(e) => {
              if (!moves) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              const thumb = e.currentTarget.firstElementChild!.getBoundingClientRect();
              const onThumb = e.clientX >= thumb.left && e.clientX <= thumb.right;
              grabRef.current = onThumb ? e.clientX - thumb.left : thumb.width / 2;
              rowRef.current!.style.scrollSnapType = 'none';
              dragTo(e.clientX);
            }}
            onPointerMove={(e) => grabRef.current !== null && dragTo(e.clientX)}
            onPointerUp={release}
            onPointerCancel={release}
          >
            <span />
          </div>
        )}
      </div>
    </section>
  );
};
