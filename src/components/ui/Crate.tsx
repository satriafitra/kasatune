/**
 * Crate: flip through records like in a shop. The front one faces you, the next
 * ones stand behind it at an angle. Drag, scroll sideways, click or use the arrows.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { sizedImage } from '../../utils/format';
import { hideBrokenImage } from './Art';

const VISIBLE = 6;

export interface CrateEntry {
  id: string;
  title: string;
  image: string;
}

export function Crate<T extends CrateEntry>({ items, label, renderCopy }: { items: T[]; label: string; renderCopy: (item: T) => React.ReactNode }) {
  const [index, setIndex] = useState(0);
  const at = Math.min(index, items.length - 1);
  const go = (to: number) => setIndex(Math.max(0, Math.min(items.length - 1, to)));
  const goRef = useRef(go);
  goRef.current = go;
  const atRef = useRef(at);
  atRef.current = at;

  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);

  // Sideways wheel / trackpad (needs a non-passive listener to keep the page still)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let sum = 0;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      sum += e.deltaX;
      if (Math.abs(sum) < 60) return;
      goRef.current(atRef.current + Math.sign(sum));
      sum = 0;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  if (items.length === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      className="crate enter"
      onKeyDown={(e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        e.stopPropagation(); // the arrow keys skip songs elsewhere
        go(at + (e.key === 'ArrowRight' ? 1 : -1));
      }}
    >
      <div
        ref={stageRef}
        className="crate-stage"
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          drag.current = { x: e.clientX, from: at, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          if (e.buttons === 0) return void (drag.current = null);
          const dx = e.clientX - d.x;
          if (!d.moved && Math.abs(dx) > 8) {
            d.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          if (d.moved) go(d.from - Math.round(dx / 70));
        }}
        onPointerUp={() => {
          // The click that ends a drag must not pick a sleeve
          setTimeout(() => (drag.current = null), 0);
        }}
        onPointerCancel={() => (drag.current = null)}
      >
        {items.map((item, i) => {
          const depth = i - at;
          if (depth < -1 || depth > VISIBLE) return null;
          const style: React.CSSProperties =
            depth < 0
              ? { transform: 'translateX(-46%) rotateY(-38deg)', opacity: 0, zIndex: 20, pointerEvents: 'none' }
              : depth === 0
                ? { transform: 'none', zIndex: 10 }
                : {
                    transform: `translateX(${86 + depth * 20}%) translateZ(${-depth * 34}px) rotateY(56deg)`,
                    zIndex: 10 - depth,
                    opacity: depth === VISIBLE ? 0 : 1,
                  };
          return (
            <button
              key={item.id}
              type="button"
              className="crate-item"
              data-depth={depth}
              style={style}
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => {
                if (!drag.current?.moved) go(i);
              }}
            >
              <img src={sizedImage(item.image, 600)} alt="" draggable={false} fetchPriority={i === 0 ? 'high' : 'auto'} onError={hideBrokenImage} />
            </button>
          );
        })}
      </div>

      <div className="crate-copy">
        <div key={items[at].id} className="k-fade-in w-full space-y-2" aria-live="polite">
          {renderCopy(items[at])}
        </div>
        <div className="mt-3 flex items-center gap-1">
          <button type="button" className="icon-btn k-press -ml-2.5" aria-label="Previous record" disabled={at === 0} onClick={() => go(at - 1)}>
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button type="button" className="icon-btn k-press" aria-label="Next record" disabled={at === items.length - 1} onClick={() => go(at + 1)}>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="ml-2 text-[13px] tabular-nums text-muted">
            {at + 1} of {items.length}
          </span>
        </div>
      </div>
    </section>
  );
}
