/** Page building blocks: Page, Display, Section, Tabs, SleeveItem. */
import React, { useEffect, useRef } from 'react';
import { Sleeve } from './Art';

/** Text size step for a title, by its length. */
export function fitOf(text: string): 's' | 'm' | 'l' | 'xl' {
  const longest = Math.max(...text.split(/\s+/).map((w) => w.length), 0);
  const size = Math.max(text.length, longest * 1.5);
  return size <= 11 ? 's' : size <= 22 ? 'm' : size <= 42 ? 'l' : 'xl';
}

/** Letters in the longest word; scripts without spaces can break anywhere. */
export const longestWord = (text: string): number =>
  Math.max(4, ...text.split(/[\s\-/\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af]+/).map((w) => w.length));
export const fitStyle = (text: string) => ({ '--word': longestWord(text) }) as React.CSSProperties;

export const Page: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="page" role="region" aria-label={label}>
    <div className="page-body">{children}</div>
  </div>
);

export const Display: React.FC<{ children: string; as?: 'h1' | 'h2'; fit?: 's' | 'm' | 'l' | 'xl'; className?: string }> = ({
  children,
  as: Tag = 'h1',
  fit,
  className = '',
}) => (
  <Tag key={children} className={`t-display enter-widen ${className}`} data-fit={fit || fitOf(children)} style={fitStyle(children)}>
    {children}
  </Tag>
);

export const Section: React.FC<{ title: string; note?: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, note, action, children }) => (
  <section aria-label={title} className="k-section">
    <div className="k-section-head">
      <div className="min-w-0">
        <h2 className="t-title">{title}</h2>
        {note && <p className="t-note mt-1">{note}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

export interface TabItem<T extends string | number> {
  id: T;
  label: string;
  count?: number;
}
/** Words in a row; the active one gets wider and carries the logo dot. */
export function Tabs<T extends string | number>({
  items,
  value,
  onChange,
  label,
  className = '',
}: {
  items: TabItem<T>[];
  value: T | null;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  // Keep the active word in view when the row scrolls
  useEffect(() => {
    const box = boxRef.current;
    const el = box?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (box && el && box.scrollWidth > box.clientWidth) {
      box.scrollTo({ left: el.offsetLeft - box.clientWidth / 3, behavior: 'smooth' });
    }
  }, [value]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    e.stopPropagation(); // the arrow keys skip songs elsewhere
    const at = items.findIndex((i) => i.id === value);
    const next = items[(at + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length];
    onChange(next.id);
    requestAnimationFrame(() => boxRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  };

  return (
    <div ref={boxRef} role="tablist" aria-label={label} onKeyDown={onKeyDown} className={`tabs no-bar relative overflow-x-auto ${className}`}>
      {items.map((t) => {
        const selected = t.id === value;
        return (
          <button key={t.id} type="button" role="tab" aria-selected={selected} tabIndex={selected || value === null ? 0 : -1} onClick={() => onChange(t.id)} className="tab">
            {t.label}
            {t.count ? <span className="tab-count">{t.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** A sleeve with its label, for a shelf or a rack. */
export const SleeveItem: React.FC<{
  title: string;
  note?: string;
  image?: string;
  art?: React.ReactNode;
  out?: boolean;
  /** In a rack every item draws its own piece of the board. */
  board?: boolean;
  ariaLabel?: string;
  onClick: () => void;
}> = ({ title, note, image, art, out, board = false, ariaLabel, onClick }) => (
  <button type="button" onClick={onClick} aria-label={ariaLabel} className="sleeve-btn">
    <Sleeve image={image} art={art} out={out} />
    {board && <span className="rack-board" aria-hidden="true" />}
    <span className="shelf-label">
      <span>{title}</span>
      {note && <span>{note}</span>}
    </span>
  </button>
);

export const EmptySleeve: React.FC<{ title: string; icon: React.ReactNode; board?: boolean; onClick: () => void }> = ({ title, icon, board = false, onClick }) => (
  <button type="button" onClick={onClick} className="sleeve-btn">
    <span className="sleeve-empty">{icon}</span>
    {board && <span className="rack-board" aria-hidden="true" />}
    <span className="shelf-label">
      <span>{title}</span>
    </span>
  </button>
);
