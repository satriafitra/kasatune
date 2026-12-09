/**
 * /ui8-kit: the Kasatune design system page.
 * Showcase banner, design tokens, core components with their states,
 * and an index of every screen (each one has its own route).
 *
 * Built from the same tokens (CSS variables) as the app, so the Light/Dark
 * toggle here previews both themes exactly as they ship.
 */

import React, { useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Mic2,
  ListMusic,
  Volume2,
  Heart,
  Search,
  Plus,
  MoreHorizontal,
  Home,
  Library,
  Radio,
  Settings,
  Camera,
  X,
  Sun,
  Moon,
  ArrowUpRight,
  Check,
  BadgeCheck,
} from 'lucide-react';
import type { KasatuneTheme } from './SettingsPage';
import { KasatuneLogoIcon } from './KasatuneLogo';
import { DEMO_ARTISTS, DEMO_ALBUMS, DEMO_TRACKS, DEMO_PLAYLISTS } from '../demo/demoData';
import { DEMO_USER } from '../demo/demoMode';

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------
const T = DEMO_TRACKS;
const nowPlaying = T[0];

const COLOR_GROUPS: Array<{
  title: string;
  items: Array<{ name: string; token: string; dark: string; light: string; note?: string }>;
}> = [
  {
    title: 'Backgrounds',
    items: [
      { name: 'Canvas', token: '--k-canvas', dark: '#050507', light: '#F6F4EF', note: 'App background' },
      { name: 'Surface', token: '--k-surface', dark: '#141418', light: '#FFFFFF', note: 'Cards, sheets, inputs' },
      { name: 'Elevated', token: '--k-elevated', dark: '#1C1C22', light: '#FFFFFF', note: 'Menus, modals' },
    ],
  },
  {
    title: 'Accent',
    items: [
      { name: 'Accent', token: '--k-accent', dark: '#FF5E2B', light: '#FF5E2B', note: 'Primary action, active state' },
      { name: 'Accent hover', token: '--k-accent-hover', dark: '#FF7A4F', light: '#E8501F' },
      { name: 'Accent tint', token: '--k-accent-tint', dark: 'rgba(255,94,43,.14)', light: 'rgba(255,94,43,.12)', note: 'Selected pills' },
    ],
  },
  {
    title: 'Text',
    items: [
      { name: 'Primary', token: '--k-ink', dark: '#FAFAFA', light: '#151519', note: 'Titles, body' },
      { name: 'Secondary', token: '--k-muted', dark: '#8E8E93', light: '#60606A', note: 'Meta, captions' },
      { name: 'Disabled', token: '--k-faint', dark: '#4A4A50', light: '#A9A9B0' },
    ],
  },
  {
    title: 'Lines & states',
    items: [
      { name: 'Hairline', token: '--k-line', dark: 'rgba(255,255,255,.07)', light: 'rgba(21,21,25,.09)' },
      { name: 'Track', token: '--k-track', dark: 'rgba(255,255,255,.14)', light: 'rgba(21,21,25,.14)', note: 'Borders, progress' },
      { name: 'Hover', token: '--k-hover', dark: 'rgba(255,255,255,.05)', light: 'rgba(21,21,25,.05)' },
    ],
  },
];

const TYPE_SCALE = [
  { name: 'Display', spec: '48 / 52 · Bold · -2%', cls: 'text-[48px] leading-[52px] font-bold tracking-[-0.02em]', sample: 'Afterglow City' },
  { name: 'Heading 1', spec: '32 / 40 · Bold · -1%', cls: 'text-[32px] leading-[40px] font-bold tracking-[-0.01em]', sample: 'Good evening, Alex' },
  { name: 'Heading 2', spec: '24 / 32 · Semibold', cls: 'text-2xl leading-8 font-semibold tracking-tight', sample: 'Featured Artists' },
  { name: 'Heading 3', spec: '19 / 26 · Bold', cls: 'text-[19px] leading-[26px] font-bold tracking-tight', sample: 'Your Playlists' },
  { name: 'Body L', spec: '15 / 22 · Medium', cls: 'text-[15px] leading-[22px] font-medium', sample: 'Neon Hearts — Nova Hale' },
  { name: 'Body', spec: '14 / 20 · Regular', cls: 'text-sm leading-5', sample: 'Glossy synths, late-night hooks and choruses built for the drive home.' },
  { name: 'Caption', spec: '12 / 16 · Medium', cls: 'text-xs leading-4 font-medium', sample: '12 songs · 48 min' },
  { name: 'Overline', spec: '11 / 14 · Semibold · +8%', cls: 'text-[11px] leading-[14px] font-semibold uppercase tracking-[0.08em]', sample: 'Now playing' },
];

const RADII = [
  { name: 'xs', px: 8, use: 'Thumbnails' },
  { name: 'sm', px: 12, use: 'Covers, rows' },
  { name: 'md', px: 16, use: 'Cards, inputs' },
  { name: 'lg', px: 20, use: 'Player dock' },
  { name: 'xl', px: 28, use: 'Sheets, modals' },
  { name: 'full', px: 999, use: 'Pills, avatars' },
];

const SPACING = [4, 8, 12, 16, 24, 32, 48, 64];

const SCREENS: Array<{ group: string; items: Array<{ name: string; path: string; img: string }> }> = [
  {
    group: 'Onboarding',
    items: [
      { name: 'Log in', path: '/login', img: DEMO_ARTISTS[0].banner },
      { name: 'Sign up', path: '/signup', img: DEMO_ARTISTS[2].banner },
    ],
  },
  {
    group: 'Listen',
    items: [
      { name: 'Home', path: '/', img: DEMO_ALBUMS[0].coverUrl },
      { name: 'Home · Now Playing open', path: '/?panel=nowplaying', img: DEMO_ALBUMS[4].coverUrl },
      { name: 'Home · Queue open', path: '/?panel=queue', img: DEMO_ALBUMS[6].coverUrl },
      { name: 'Explore', path: '/explore', img: DEMO_ALBUMS[7].coverUrl },
      { name: 'Search results', path: '/explore?q=night', img: DEMO_ALBUMS[8].coverUrl },
      { name: 'Genre filter', path: '/explore?genre=Synthwave', img: DEMO_ALBUMS[6].coverUrl },
      { name: 'Synced lyrics', path: '/lyrics', img: DEMO_ALBUMS[2].coverUrl },
      { name: 'Live Sync', path: '/live', img: DEMO_ALBUMS[5].coverUrl },
    ],
  },
  {
    group: 'Browse',
    items: [
      { name: 'Artist', path: '/artist/1', img: DEMO_ARTISTS[0].portrait },
      { name: 'Album', path: '/album/1', img: DEMO_ALBUMS[0].coverUrl },
      { name: 'Playlist', path: '/playlist/1', img: DEMO_PLAYLISTS[0].coverUrl || DEMO_ALBUMS[6].coverUrl },
      { name: 'Edit playlist', path: '/playlist/1?modal=edit-playlist', img: DEMO_ALBUMS[9].coverUrl },
    ],
  },
  {
    group: 'Library',
    items: [
      { name: 'Liked Songs', path: '/favorites', img: DEMO_ALBUMS[3].coverUrl },
      { name: 'Your playlists', path: '/playlists', img: DEMO_ALBUMS[10].coverUrl },
      { name: 'Artists', path: '/artists', img: DEMO_ARTISTS[3].portrait },
      { name: 'Add artist', path: '/artists?modal=add-artist', img: DEMO_ARTISTS[5].portrait },
      { name: 'Settings & profile', path: '/settings', img: DEMO_ALBUMS[11].coverUrl },
    ],
  },
  {
    group: 'Mobile (390 × 844)',
    items: [
      { name: 'Player sheet', path: '/?player=open', img: DEMO_ALBUMS[1].coverUrl },
      { name: 'Lyrics sheet', path: '/?player=lyrics', img: DEMO_ALBUMS[2].coverUrl },
      { name: 'Queue sheet', path: '/?player=queue', img: DEMO_ALBUMS[5].coverUrl },
    ],
  },
];

const SCREEN_COUNT = SCREENS.reduce((n, g) => n + g.items.length, 0);

// ---------------------------------------------------------------------------
// Layout helpers
// ---------------------------------------------------------------------------
const Section: React.FC<{ id: string; eyebrow: string; title: string; intro?: string; children: React.ReactNode }> = ({
  id,
  eyebrow,
  title,
  intro,
  children,
}) => (
  <section id={id} className="scroll-mt-24 py-16 sm:py-20 border-t border-[var(--k-line)]">
    <div className="max-w-[720px] mb-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--k-accent)]">{eyebrow}</p>
      <h2 className="mt-2 text-[32px] leading-[40px] font-bold tracking-[-0.01em] text-[var(--k-ink)]">{title}</h2>
      {intro && <p className="mt-3 text-[15px] leading-[22px] text-[var(--k-muted)]">{intro}</p>}
    </div>
    {children}
  </section>
);

const Spec: React.FC<{ title: string; meta?: string; children: React.ReactNode; className?: string }> = ({
  title,
  meta,
  children,
  className = '',
}) => (
  <div className={`rounded-[20px] border border-[var(--k-line)] bg-[var(--k-surface)] overflow-hidden ${className}`}>
    <div className="flex items-center justify-between gap-3 px-5 h-12 border-b border-[var(--k-line)]">
      <p className="text-[13px] font-semibold text-[var(--k-ink)]">{title}</p>
      {meta && <p className="text-[11px] text-[var(--k-muted)] tabular-nums">{meta}</p>}
    </div>
    <div className="p-5 sm:p-6">{children}</div>
  </div>
);

const StateLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--k-muted)] mb-2">{children}</p>
);

const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.round(ms / 1000) % 60).padStart(2, '0')}`;

// ---------------------------------------------------------------------------
// Component replicas (same markup and tokens as the app)
// ---------------------------------------------------------------------------
const PlayCircle: React.FC<{ size?: 'sm' | 'md' | 'lg'; playing?: boolean; accent?: boolean }> = ({
  size = 'md',
  playing = false,
  accent = false,
}) => {
  const dims = size === 'lg' ? 'w-14 h-14' : size === 'md' ? 'w-11 h-11' : 'w-9 h-9';
  const icon = size === 'lg' ? 'w-6 h-6' : 'w-4 h-4';
  return (
    <span
      className={`${dims} rounded-full flex items-center justify-center flex-shrink-0 ${
        accent ? 'bg-[var(--k-accent)] text-white shadow-[0_10px_24px_-8px_rgba(255,94,43,0.7)]' : 'bg-[var(--k-ink)] text-[var(--k-canvas)]'
      }`}
    >
      {playing ? <Pause className={`${icon} fill-current`} /> : <Play className={`${icon} fill-current translate-x-[1px]`} />}
    </span>
  );
};

const Progress: React.FC<{ value: number }> = ({ value }) => (
  <span className="relative block h-1 flex-1 rounded-full bg-[var(--k-track)]">
    <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--k-ink)]" style={{ width: `${value}%` }} />
    <span className="absolute top-1/2 -translate-y-1/2 -ml-1.5 w-3 h-3 rounded-full bg-[var(--k-ink)] shadow" style={{ left: `${value}%` }} />
  </span>
);

const TopNav: React.FC = () => (
  <div className="flex items-center gap-4 h-16 px-4 rounded-[20px] bg-[var(--k-canvas)] border border-[var(--k-line)]">
    <KasatuneLogoIcon size={32} />
    <span className="text-[15px] font-bold tracking-tight text-[var(--k-ink)]">Kasatune</span>
    <nav className="hidden md:flex items-center gap-1 ml-2" aria-label="Example navigation">
      {[
        ['Home', true],
        ['Explore', false],
        ['Library', false],
        ['Live', false],
      ].map(([label, active]) => (
        <span
          key={String(label)}
          className={`h-9 px-3.5 rounded-full flex items-center text-[13px] font-semibold ${
            active ? 'bg-[var(--k-hover)] text-[var(--k-ink)]' : 'text-[var(--k-muted)]'
          }`}
        >
          {label}
        </span>
      ))}
    </nav>
    <span className="ml-auto hidden sm:flex items-center gap-2 h-10 w-[240px] px-3.5 rounded-full bg-[var(--k-surface)] border border-[var(--k-line)] text-[13px] text-[var(--k-muted)]">
      <Search className="w-4 h-4" /> Search artists, songs
    </span>
    <span className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--k-muted)] ml-auto sm:ml-0">
      <Settings className="w-[18px] h-[18px]" />
    </span>
    <img src={DEMO_USER.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover" />
  </div>
);

const PlayerDock: React.FC = () => (
  <div className="kasatune-glass-dock w-full h-[64px] rounded-[20px] pl-2.5 pr-3 grid grid-cols-[minmax(150px,1fr)_minmax(220px,1.6fr)_auto] items-center gap-4">
    <div className="flex items-center gap-3 min-w-0">
      <img src={nowPlaying.coverUrl} alt="" className="w-11 h-11 rounded-xl object-cover flex-shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-[var(--k-ink)] leading-tight">{nowPlaying.title}</p>
        <p className="truncate text-[11px] text-[var(--k-muted)] leading-tight mt-1">{nowPlaying.artist}</p>
      </div>
      <Heart className="w-4 h-4 text-[var(--k-accent)] fill-current flex-shrink-0" />
    </div>
    <div className="flex items-center gap-3 min-w-0">
      <SkipBack className="w-4 h-4 fill-current text-[var(--k-ink)] flex-shrink-0" />
      <PlayCircle size="sm" playing />
      <SkipForward className="w-4 h-4 fill-current text-[var(--k-ink)] flex-shrink-0" />
      <span className="text-[11px] tabular-nums text-[var(--k-muted)] w-8 text-right">1:04</span>
      <Progress value={34} />
      <span className="text-[11px] tabular-nums text-[var(--k-muted)] w-8">{fmt(nowPlaying.durationMs)}</span>
    </div>
    <div className="hidden sm:flex items-center gap-3 text-[var(--k-muted)]">
      <Shuffle className="w-[15px] h-[15px]" />
      <Repeat className="w-[15px] h-[15px]" />
      <Mic2 className="w-[15px] h-[15px] text-[var(--k-accent)]" />
      <ListMusic className="w-[15px] h-[15px]" />
      <Volume2 className="w-[15px] h-[15px] hidden lg:block" />
    </div>
  </div>
);

const ArtistCard: React.FC<{ i: number; state?: 'default' | 'hover' | 'active' }> = ({ i, state = 'default' }) => {
  const a = DEMO_ARTISTS[i];
  return (
    <div className={`w-[156px] rounded-2xl p-3 transition-colors ${state !== 'default' ? 'bg-[var(--k-hover)]' : ''}`}>
      <div className="relative">
        <img
          src={a.portrait}
          alt=""
          className={`w-full aspect-square rounded-full object-cover ${state === 'active' ? 'ring-2 ring-[var(--k-accent)] ring-offset-2 ring-offset-[var(--k-surface)]' : ''}`}
        />
        {state !== 'default' && (
          <span className="absolute right-0 bottom-0">
            <PlayCircle size="md" accent playing={state === 'active'} />
          </span>
        )}
      </div>
      <p className="mt-3 text-sm font-semibold text-[var(--k-ink)] truncate">{a.name}</p>
      <p className="text-xs text-[var(--k-muted)] mt-0.5">Artist</p>
    </div>
  );
};

const PlaylistCard: React.FC<{ i: number; state?: 'default' | 'hover' }> = ({ i, state = 'default' }) => {
  const p = DEMO_PLAYLISTS[i];
  const cover = p.coverUrl || DEMO_ALBUMS[(i * 3) % DEMO_ALBUMS.length].coverUrl;
  return (
    <div className={`w-[176px] rounded-2xl p-3 transition-colors ${state === 'hover' ? 'bg-[var(--k-hover)]' : ''}`}>
      <div className="relative">
        <img src={cover} alt="" className="w-full aspect-square rounded-xl object-cover shadow-[0_14px_30px_-14px_rgba(0,0,0,0.7)]" />
        {state === 'hover' && (
          <span className="absolute right-2.5 bottom-2.5">
            <PlayCircle size="md" accent />
          </span>
        )}
      </div>
      <p className="mt-3 text-sm font-semibold text-[var(--k-ink)] truncate">{p.name}</p>
      <p className="text-xs text-[var(--k-muted)] mt-0.5 truncate">Playlist · {p.tracks.length} songs</p>
    </div>
  );
};

const TrackRow: React.FC<{ i: number; state: 'default' | 'hover' | 'active'; compact?: boolean }> = ({ i, state, compact = false }) => {
  const t = T[i];
  const active = state === 'active';
  return (
    <div className={`flex items-center gap-4 pl-3 pr-2 h-[60px] rounded-xl ${state !== 'default' ? 'bg-[var(--k-hover)]' : ''}`}>
      <span className="w-6 flex justify-center flex-shrink-0">
        {active ? (
          <span className="flex items-end gap-[2px] h-3.5">
            {[0, 1, 2].map((b) => (
              <span key={b} className="kasatune-eq-bar w-[3px] h-full rounded-full bg-[var(--k-accent)]" style={{ animationDelay: `${b * 0.18}s` }} />
            ))}
          </span>
        ) : state === 'hover' ? (
          <Play className="w-3.5 h-3.5 fill-current text-[var(--k-ink)]" />
        ) : (
          <span className="text-[13px] tabular-nums text-[var(--k-muted)]">{i + 1}</span>
        )}
      </span>
      <img src={t.coverUrl} alt="" className="w-11 h-11 rounded-lg object-cover flex-shrink-0" />
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium truncate ${active ? 'text-[var(--k-accent)]' : 'text-[var(--k-ink)]'}`}>{t.title}</p>
        <p className="text-xs text-[var(--k-muted)] truncate mt-0.5">{t.artist}</p>
      </div>
      {!compact && <p className="hidden md:block w-[180px] text-xs text-[var(--k-muted)] truncate">{t.album}</p>}
      <Heart
        className={`w-4 h-4 flex-shrink-0 ${active ? 'text-[var(--k-accent)] fill-current' : state === 'hover' ? 'text-[var(--k-muted)]' : 'opacity-0'}`}
      />
      <span className="text-xs tabular-nums text-[var(--k-muted)] w-10 text-right">{fmt(t.durationMs)}</span>
      <MoreHorizontal className={`w-4 h-4 text-[var(--k-muted)] ${state === 'default' ? 'opacity-0' : ''}`} />
    </div>
  );
};

const Btn: React.FC<{ kind: 'primary' | 'secondary' | 'ghost' | 'danger'; state?: 'default' | 'hover' | 'disabled'; children: React.ReactNode; icon?: React.ReactNode }> = ({
  kind,
  state = 'default',
  children,
  icon,
}) => {
  const base = 'h-11 px-5 rounded-full inline-flex items-center gap-2 text-sm font-semibold whitespace-nowrap';
  const styles = {
    primary: state === 'hover' ? 'bg-[var(--k-accent-hover)] text-white' : 'bg-[var(--k-accent)] text-white',
    secondary:
      state === 'hover'
        ? 'bg-[var(--k-hover)] text-[var(--k-ink)] border border-[var(--k-ink)]'
        : 'bg-transparent text-[var(--k-ink)] border border-[var(--k-track)]',
    ghost: state === 'hover' ? 'bg-[var(--k-hover)] text-[var(--k-ink)]' : 'text-[var(--k-ink)]',
    danger: state === 'hover' ? 'bg-[#E5484D] text-white' : 'bg-[#E5484D]/12 text-[#E5484D]',
  }[kind];
  return <span className={`${base} ${styles} ${state === 'disabled' ? 'opacity-40' : ''}`}>{icon}{children}</span>;
};

const Field: React.FC<{ label: string; value?: string; placeholder?: string; state?: 'default' | 'focus' | 'error'; hint?: string }> = ({
  label,
  value,
  placeholder,
  state = 'default',
  hint,
}) => (
  <div className="w-full">
    <p className="text-xs font-semibold text-[var(--k-ink)] mb-1.5">{label}</p>
    <div
      className={`h-12 px-4 rounded-2xl flex items-center bg-[var(--k-canvas)] border text-[15px] ${
        state === 'focus'
          ? 'border-[var(--k-accent)] shadow-[0_0_0_4px_rgba(255,94,43,0.16)]'
          : state === 'error'
            ? 'border-[#E5484D]'
            : 'border-[var(--k-line)]'
      }`}
    >
      {value ? <span className="text-[var(--k-ink)]">{value}</span> : <span className="text-[var(--k-muted)]">{placeholder}</span>}
      {state === 'focus' && <span className="w-px h-5 bg-[var(--k-accent)] ml-0.5 animate-pulse" />}
    </div>
    {hint && <p className={`mt-1.5 text-xs ${state === 'error' ? 'text-[#E5484D]' : 'text-[var(--k-muted)]'}`}>{hint}</p>}
  </div>
);

const EditModal: React.FC = () => {
  const p = DEMO_PLAYLISTS[0];
  return (
    <div className="relative rounded-[28px] overflow-hidden p-6 sm:p-10 bg-[radial-gradient(120%_120%_at_0%_0%,rgba(255,94,43,0.25),transparent_55%),var(--k-canvas)]">
      <div className="absolute inset-0 bg-black/40" aria-hidden="true" />
      <div className="relative max-w-[520px] mx-auto rounded-[28px] bg-[var(--k-surface)] border border-[var(--k-line)] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.7)] p-6">
        <div className="flex items-center justify-between">
          <p className="text-lg font-bold text-[var(--k-ink)]">Edit details</p>
          <span className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--k-muted)] bg-[var(--k-hover)]">
            <X className="w-4 h-4" />
          </span>
        </div>
        <div className="mt-5 grid grid-cols-[132px_1fr] gap-4">
          <div className="relative w-[132px] h-[132px] rounded-2xl overflow-hidden">
            <img src={p.coverUrl} alt="" className="w-full h-full object-cover" />
            <span className="absolute right-2 bottom-2 w-8 h-8 rounded-full bg-black/60 backdrop-blur flex items-center justify-center text-white">
              <Camera className="w-4 h-4" />
            </span>
          </div>
          <div className="space-y-3">
            <Field label="Name" value={p.name} state="focus" />
            <div className="h-[60px] px-4 py-3 rounded-2xl bg-[var(--k-canvas)] border border-[var(--k-line)] text-sm text-[var(--k-muted)]">
              {p.description}
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Btn kind="ghost">Cancel</Btn>
          <Btn kind="primary">Save</Btn>
        </div>
      </div>
    </div>
  );
};

const PhoneFrame: React.FC<{ children: React.ReactNode; label: string }> = ({ children, label }) => (
  <figure className="flex flex-col items-center gap-3">
    <div className="relative w-[262px] h-[566px] rounded-[44px] p-[9px] bg-[#0C0C0F] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8),inset_0_0_0_1px_rgba(255,255,255,0.08)]">
      <div className="relative w-full h-full rounded-[36px] overflow-hidden bg-[var(--k-canvas)]">
        <span className="absolute top-2 left-1/2 -translate-x-1/2 w-[86px] h-[24px] rounded-full bg-black z-20" aria-hidden="true" />
        {children}
      </div>
    </div>
    <figcaption className="text-xs font-medium text-[var(--k-muted)]">{label}</figcaption>
  </figure>
);

const MobileHome: React.FC = () => (
  <div className="absolute inset-0 pt-11 text-[var(--k-ink)]">
    <div className="px-4 flex items-center justify-between">
      <p className="text-[19px] font-bold tracking-tight">Good evening</p>
      <img src={DEMO_USER.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover" />
    </div>
    <p className="px-4 mt-4 text-[13px] font-bold">Featured Artists</p>
    <div className="mt-2 flex gap-3 px-4">
      {[0, 3, 2].map((i) => (
        <div key={i} className="w-[68px] flex-shrink-0 text-center">
          <img src={DEMO_ARTISTS[i].portrait} alt="" className="w-[68px] h-[68px] rounded-full object-cover" />
          <p className="mt-1.5 text-[10px] font-semibold truncate">{DEMO_ARTISTS[i].name}</p>
        </div>
      ))}
    </div>
    <p className="px-4 mt-4 text-[13px] font-bold">Your Playlists</p>
    <div className="mt-2 flex gap-3 px-4">
      {[0, 2].map((i) => (
        <div key={i} className="w-[104px] flex-shrink-0">
          <img src={DEMO_PLAYLISTS[i].coverUrl} alt="" className="w-[104px] h-[104px] rounded-xl object-cover" />
          <p className="mt-1.5 text-[11px] font-semibold truncate">{DEMO_PLAYLISTS[i].name}</p>
        </div>
      ))}
    </div>
    <div className="absolute inset-x-2 bottom-[60px] h-12 rounded-[12px] flex items-center gap-2 pl-1.5 pr-2 bg-[#5A2A1C] kasatune-on-photo">
      <img src={nowPlaying.coverUrl} alt="" className="w-9 h-9 rounded-[8px] object-cover" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold text-white truncate">{nowPlaying.title}</p>
        <p className="text-[10px] text-white/70 truncate">{nowPlaying.artist}</p>
      </div>
      <Pause className="w-4 h-4 fill-white text-white" />
      <SkipForward className="w-4 h-4 fill-white text-white" />
      <span className="absolute left-2 right-2 bottom-0 h-[2px] rounded-full bg-white/20">
        <span className="block h-full w-1/3 bg-white rounded-full" />
      </span>
    </div>
    <div className="absolute inset-x-0 bottom-0 h-[54px] border-t border-[var(--k-line)] bg-[var(--k-canvas)] grid grid-cols-4">
      {[
        [Home, 'Home', true],
        [Search, 'Search', false],
        [Library, 'Library', false],
        [Radio, 'Live', false],
      ].map(([Icon, label, active]) => {
        const I = Icon as typeof Home;
        return (
          <span key={String(label)} className={`flex flex-col items-center justify-center gap-1 ${active ? 'text-[var(--k-accent)]' : 'text-[var(--k-muted)]'}`}>
            <I className="w-[18px] h-[18px]" />
            <span className="text-[9px] font-semibold">{String(label)}</span>
          </span>
        );
      })}
    </div>
  </div>
);

const MobileLyrics: React.FC = () => {
  const lines = (T[16].syncedLyrics || '').split('\n').slice(0, 9).map((l) => l.replace(/^\[[^\]]+\]\s*/, ''));
  return (
    <div className="absolute inset-0 pt-12 px-5 kasatune-on-photo bg-[linear-gradient(180deg,#5B2A6E_0%,#22122B_100%)] text-white">
      <div className="flex items-center gap-2.5">
        <img src={T[16].coverUrl} alt="" className="w-10 h-10 rounded-lg object-cover" />
        <div className="min-w-0">
          <p className="text-[12px] font-semibold truncate">{T[16].title}</p>
          <p className="text-[11px] text-white/65 truncate">{T[16].artist}</p>
        </div>
      </div>
      <div className="mt-6 space-y-3.5">
        {lines.map((l, i) => (
          <p key={i} className={`text-[19px] leading-[25px] font-bold tracking-tight ${i === 2 ? 'text-white' : i < 2 ? 'text-white/40' : 'text-white/25'}`}>
            {l}
          </p>
        ))}
      </div>
    </div>
  );
};

const MobilePlayer: React.FC = () => (
  <div className="absolute inset-0 pt-12 px-5 kasatune-on-photo bg-[linear-gradient(180deg,#7A3418_0%,#1B0F0B_100%)] text-white">
    <div className="mx-auto w-9 h-1 rounded-full bg-white/30" />
    <div className="mt-3 grid grid-cols-3 text-center text-[11px] font-semibold">
      <span className="text-white">Song</span>
      <span className="text-white/55">Lyrics</span>
      <span className="text-white/55">Queue</span>
    </div>
    <img src={nowPlaying.coverUrl} alt="" className="mt-6 w-full aspect-square rounded-2xl object-cover shadow-[0_30px_50px_-20px_rgba(0,0,0,0.8)]" />
    <div className="mt-6 flex items-center justify-between">
      <div className="min-w-0">
        <p className="text-[17px] font-bold truncate">{nowPlaying.title}</p>
        <p className="text-[13px] text-white/70 truncate">{nowPlaying.artist}</p>
      </div>
      <Heart className="w-5 h-5 text-[var(--k-accent)] fill-current" />
    </div>
    <span className="mt-4 block h-1 rounded-full bg-white/20">
      <span className="block h-full w-1/3 rounded-full bg-white" />
    </span>
    <div className="mt-1.5 flex justify-between text-[10px] text-white/60 tabular-nums">
      <span>1:04</span>
      <span>{fmt(nowPlaying.durationMs)}</span>
    </div>
    <div className="mt-3 flex items-center justify-between px-1">
      <Shuffle className="w-4 h-4 text-white/70" />
      <SkipBack className="w-6 h-6 fill-white" />
      <span className="w-14 h-14 rounded-full bg-white text-[#111114] flex items-center justify-center">
        <Pause className="w-6 h-6 fill-current" />
      </span>
      <SkipForward className="w-6 h-6 fill-white" />
      <Repeat className="w-4 h-4 text-white/70" />
    </div>
  </div>
);

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export const Ui8KitPage: React.FC<{ theme: KasatuneTheme; onChangeTheme: (t: KasatuneTheme) => void }> = ({
  theme,
  onChangeTheme,
}) => {
  const [copied, setCopied] = useState<string | null>(null);
  const isDark = theme === 'dark';

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(text);
    setTimeout(() => setCopied((c) => (c === text ? null : c)), 1400);
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[var(--k-canvas)] text-[var(--k-ink)] overflow-x-hidden">
      {/* Kit header */}
      <header className="sticky top-0 z-40 border-b border-[var(--k-line)] bg-[var(--k-canvas)]/85 backdrop-blur-xl">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center gap-4">
          <KasatuneLogoIcon size={30} />
          <p className="text-[15px] font-bold tracking-tight">Kasatune</p>
          <span className="hidden sm:inline-flex h-6 px-2.5 rounded-full items-center text-[11px] font-semibold bg-[var(--k-hover)] text-[var(--k-muted)]">
            UI Kit 1.0
          </span>
          <nav className="hidden md:flex items-center gap-1 ml-4 text-[13px] font-semibold text-[var(--k-muted)]" aria-label="Kit sections">
            {[
              ['Tokens', '#tokens'],
              ['Components', '#components'],
              ['Screens', '#screens'],
            ].map(([l, h]) => (
              <a key={h} href={h} className="h-9 px-3 rounded-full flex items-center hover:text-[var(--k-ink)] hover:bg-[var(--k-hover)]">
                {l}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <div className="flex p-1 rounded-full bg-[var(--k-surface)] border border-[var(--k-line)]" role="group" aria-label="Theme">
              {(['dark', 'light'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChangeTheme(t)}
                  aria-pressed={theme === t}
                  className={`h-8 px-3 rounded-full flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                    theme === t ? 'bg-[var(--k-ink)] text-[var(--k-canvas)]' : 'text-[var(--k-muted)] hover:text-[var(--k-ink)]'
                  }`}
                >
                  {t === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{t === 'dark' ? 'Dark' : 'Light'}</span>
                </button>
              ))}
            </div>
            <a
              href="/"
              className="k-press h-10 px-4 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold bg-[var(--k-accent)] text-white hover:bg-[var(--k-accent-hover)]"
            >
              Open demo <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-5 sm:px-8">
        {/* Showcase banner */}
        <section className="pt-14 sm:pt-20 pb-16 grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-12 items-center">
          <div>
            <p className="inline-flex items-center gap-2 h-8 px-3 rounded-full text-xs font-semibold bg-[var(--k-accent-tint,rgba(255,94,43,.14))] text-[var(--k-accent)]">
              <BadgeCheck className="w-4 h-4" /> Music streaming web UI kit
            </p>
            <h1 className="mt-5 text-[44px] sm:text-[56px] lg:text-[50px] xl:text-[62px] leading-[1.02] font-bold tracking-[-0.03em]">
              Kasatune<span className="text-[var(--k-accent)]">.</span>
              <br />
              <span className="text-[var(--k-muted)]">Music that moves with you.</span>
            </h1>
            <p className="mt-5 max-w-[460px] text-[15px] leading-[24px] text-[var(--k-muted)]">
              A complete listening experience: home feed, search, artist and album pages, playlists, synced lyrics and Live
              Sync with friends. Designed for desktop and phones, in dark and light.
            </p>
            <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-3">
              {[
                [String(SCREEN_COUNT), 'Screens & states'],
                ['60+', 'Components'],
                ['2', 'Themes'],
                ['390', 'Mobile width'],
              ].map(([n, l]) => (
                <div key={l} className="rounded-2xl border border-[var(--k-line)] bg-[var(--k-surface)] px-4 py-3.5">
                  <p className="text-[22px] font-bold tracking-tight tabular-nums">{n}</p>
                  <p className="text-[11px] text-[var(--k-muted)] mt-0.5">{l}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Collage */}
          <div className="relative min-h-[460px]">
            <div className="absolute -inset-6 rounded-[40px] bg-[radial-gradient(60%_60%_at_70%_30%,rgba(255,94,43,0.28),transparent_70%)]" aria-hidden="true" />
            <div className="relative rounded-[24px] border border-[var(--k-line)] bg-[var(--k-surface)] p-4 shadow-[var(--k-shadow-lift)]">
              <div className="relative h-[180px] rounded-[18px] overflow-hidden kasatune-on-photo">
                <img src={DEMO_ARTISTS[0].banner} alt="" className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute left-5 bottom-4 right-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/75">Verified artist</p>
                    <p className="text-[34px] leading-none font-bold tracking-tight text-white">{DEMO_ARTISTS[0].name}</p>
                    <p className="mt-1.5 text-xs text-white/70">4,821,330 monthly listeners</p>
                  </div>
                  <PlayCircle size="lg" accent />
                </div>
              </div>
              <div className="mt-3 space-y-0.5">
                <TrackRow i={0} state="active" compact />
                <TrackRow i={1} state="hover" compact />
                <TrackRow i={2} state="default" compact />
              </div>
            </div>
            <div className="relative -mt-6 mx-6 hidden sm:block">
              <PlayerDock />
            </div>
            <div className="absolute -right-2 -top-8 hidden xl:block rotate-[4deg] scale-[0.62] origin-top-right">
              <PhoneFrame label="">
                <MobileHome />
              </PhoneFrame>
            </div>
          </div>
        </section>

        {/* Tokens */}
        <Section id="tokens" eyebrow="Foundations" title="Design tokens" intro="Every screen is built from these variables. Switch the theme at the top to see the light values.">
          <div className="grid md:grid-cols-2 gap-5">
            {COLOR_GROUPS.map((g) => (
              <Spec key={g.title} title={g.title} meta={`${g.items.length} tokens`}>
                <div className="grid grid-cols-3 gap-3">
                  {g.items.map((c) => {
                    const value = isDark ? c.dark : c.light;
                    return (
                      <button key={c.name} type="button" onClick={() => copy(value)} className="text-left group" title={`Copy ${value}`}>
                        <span
                          className="block h-20 rounded-2xl border border-[var(--k-line)] transition-transform group-hover:-translate-y-0.5"
                          style={{ background: value }}
                        />
                        <span className="block mt-2.5 text-[13px] font-semibold text-[var(--k-ink)]">{c.name}</span>
                        <span className="flex items-center gap-1 text-[11px] text-[var(--k-muted)] font-mono">
                          {copied === value ? (
                            <>
                              <Check className="w-3 h-3 text-[var(--k-accent)]" /> Copied
                            </>
                          ) : (
                            value
                          )}
                        </span>
                        <span className="block text-[11px] text-[var(--k-muted)] font-mono opacity-70">{c.token}</span>
                      </button>
                    );
                  })}
                </div>
              </Spec>
            ))}
          </div>

          <div className="mt-5 grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-5">
            <Spec title="Type scale" meta="Plus Jakarta Sans">
              <div className="divide-y divide-[var(--k-line)]">
                {TYPE_SCALE.map((t) => (
                  <div key={t.name} className="py-4 first:pt-0 last:pb-0 grid sm:grid-cols-[120px_1fr] gap-2 sm:gap-6 items-baseline">
                    <div>
                      <p className="text-[13px] font-semibold text-[var(--k-ink)]">{t.name}</p>
                      <p className="text-[11px] text-[var(--k-muted)] tabular-nums">{t.spec}</p>
                    </div>
                    <p className={`${t.cls} text-[var(--k-ink)] truncate`}>{t.sample}</p>
                  </div>
                ))}
              </div>
            </Spec>

            <div className="space-y-5">
              <Spec title="Corner radius">
                <div className="grid grid-cols-3 gap-4">
                  {RADII.map((r) => (
                    <div key={r.name}>
                      <span
                        className="block h-16 border-2 border-[var(--k-accent)] bg-[var(--k-accent-tint,rgba(255,94,43,.14))]"
                        style={{ borderRadius: Math.min(r.px, 32) }}
                      />
                      <p className="mt-2 text-[13px] font-semibold">
                        {r.name} <span className="text-[var(--k-muted)] font-normal tabular-nums">{r.px === 999 ? '∞' : r.px}</span>
                      </p>
                      <p className="text-[11px] text-[var(--k-muted)]">{r.use}</p>
                    </div>
                  ))}
                </div>
              </Spec>
              <Spec title="Spacing" meta="4 pt grid">
                <div className="flex items-end gap-3">
                  {SPACING.map((s) => (
                    <div key={s} className="flex flex-col items-center gap-2">
                      <span className="block w-4 rounded-[4px] bg-[var(--k-accent)]" style={{ height: s }} />
                      <span className="text-[11px] tabular-nums text-[var(--k-muted)]">{s}</span>
                    </div>
                  ))}
                </div>
              </Spec>
            </div>
          </div>

          <Spec title="Glass & elevation" meta="Player dock, sheets" className="mt-5">
            <div className="grid md:grid-cols-3 gap-5">
              <div className="relative h-[190px] rounded-[20px] overflow-hidden kasatune-on-photo">
                <img src={DEMO_ALBUMS[6].coverUrl} alt="" className="absolute inset-0 w-full h-full object-cover scale-110" />
                <div className="absolute inset-x-4 bottom-4 kasatune-glass-dock rounded-[18px] p-4">
                  <p className="text-[13px] font-semibold text-white">Glass dock</p>
                  <p className="text-[11px] text-white/70 mt-1 font-mono">blur 28 · saturate 185% · 1px white/11</p>
                </div>
              </div>
              <div className="h-[190px] rounded-[20px] bg-[var(--k-canvas)] border border-[var(--k-line)] flex items-center justify-center">
                <div className="w-[70%] h-[110px] rounded-[18px] bg-[var(--k-surface)] shadow-[var(--k-shadow-lift)] p-4">
                  <p className="text-[13px] font-semibold">Lift shadow</p>
                  <p className="text-[11px] text-[var(--k-muted)] mt-1 font-mono">0 22 44 -18 · black/75</p>
                </div>
              </div>
              <div className="h-[190px] rounded-[20px] bg-[var(--k-canvas)] border border-[var(--k-line)] flex items-center justify-center">
                <div className="w-[70%] h-[110px] rounded-[18px] bg-[var(--k-surface)] border border-[var(--k-line)] p-4">
                  <p className="text-[13px] font-semibold">Flat surface</p>
                  <p className="text-[11px] text-[var(--k-muted)] mt-1 font-mono">surface · 1px hairline</p>
                </div>
              </div>
            </div>
          </Spec>
        </Section>

        {/* Components */}
        <Section id="components" eyebrow="Library" title="Core components" intro="Each component is shown in its main states, exactly as it renders in the app.">
          <div className="space-y-5">
            <Spec title="Top navigation" meta="Desktop · 64 px">
              <TopNav />
            </Spec>

            <Spec title="Floating player bar" meta="Glass dock · 64 px">
              <div className="relative rounded-[20px] overflow-hidden p-6 kasatune-on-photo">
                <img src={DEMO_ARTISTS[1].banner} alt="" className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/30" />
                <div className="relative">
                  <PlayerDock />
                </div>
              </div>
            </Spec>

            <div className="grid lg:grid-cols-2 gap-5">
              <Spec title="Artist card" meta="Circle · 156 px">
                <div className="flex flex-wrap gap-2">
                  {(['default', 'hover', 'active'] as const).map((s, i) => (
                    <div key={s}>
                      <StateLabel>{s}</StateLabel>
                      <ArtistCard i={[0, 2, 3][i]} state={s} />
                    </div>
                  ))}
                </div>
              </Spec>
              <Spec title="Playlist card" meta="Square · 176 px">
                <div className="flex flex-wrap gap-2">
                  {(['default', 'hover'] as const).map((s, i) => (
                    <div key={s}>
                      <StateLabel>{s}</StateLabel>
                      <PlaylistCard i={i * 2} state={s} />
                    </div>
                  ))}
                </div>
              </Spec>
            </div>

            <Spec title="Track row" meta="60 px">
              <div className="space-y-4">
                {(['default', 'hover', 'active'] as const).map((s, i) => (
                  <div key={s}>
                    <StateLabel>{s === 'active' ? 'Active · playing' : s}</StateLabel>
                    <TrackRow i={[4, 8, 0][i]} state={s} />
                  </div>
                ))}
              </div>
            </Spec>

            <div className="grid lg:grid-cols-2 gap-5">
              <Spec title="Buttons" meta="44 px · pill">
                <div className="space-y-5">
                  {(['default', 'hover', 'disabled'] as const).map((s) => (
                    <div key={s}>
                      <StateLabel>{s}</StateLabel>
                      <div className="flex flex-wrap gap-2.5">
                        <Btn kind="primary" state={s} icon={<Play className="w-4 h-4 fill-current" />}>
                          Play
                        </Btn>
                        <Btn kind="secondary" state={s} icon={<Plus className="w-4 h-4" />}>
                          Follow
                        </Btn>
                        <Btn kind="ghost" state={s}>
                          Cancel
                        </Btn>
                        <Btn kind="danger" state={s}>
                          Delete
                        </Btn>
                      </div>
                    </div>
                  ))}
                  <div>
                    <StateLabel>Play buttons</StateLabel>
                    <div className="flex items-center gap-3">
                      <PlayCircle size="sm" />
                      <PlayCircle size="md" />
                      <PlayCircle size="lg" accent />
                      <PlayCircle size="lg" accent playing />
                      <span className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--k-hover)] text-[var(--k-ink)]">
                        <Heart className="w-4 h-4" />
                      </span>
                      <span className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--k-hover)] text-[var(--k-accent)]">
                        <Heart className="w-4 h-4 fill-current" />
                      </span>
                    </div>
                  </div>
                </div>
              </Spec>

              <Spec title="Inputs & chips" meta="48 px">
                <div className="space-y-4">
                  <div className="h-12 px-4 rounded-2xl flex items-center gap-3 bg-[var(--k-canvas)] border border-[var(--k-line)] text-[15px] text-[var(--k-muted)]">
                    <Search className="w-[18px] h-[18px]" /> Artists, songs, albums or moods
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label="Email" placeholder="you@example.com" />
                    <Field label="Playlist name" value="Night Drive" state="focus" />
                    <Field label="Password" value="••••••" state="error" hint="Use at least 8 characters." />
                    <Field label="Display name" value="Alex Morgan" hint="Shown on your profile." />
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {['All', 'Synth-pop', 'Lo-fi', 'Dream Pop', 'R&B'].map((c, i) => (
                      <span
                        key={c}
                        className={`h-9 px-4 rounded-full flex items-center text-[13px] font-semibold border ${
                          i === 1 ? 'bg-[var(--k-ink)] text-[var(--k-canvas)] border-transparent' : 'border-[var(--k-track)] text-[var(--k-ink)]'
                        }`}
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              </Spec>
            </div>

            <Spec title="Modal" meta="Edit playlist · 520 px">
              <EditModal />
            </Spec>

            <Spec title="Mobile" meta="390 × 844 · mini player, bottom nav, player sheet">
              <div className="flex flex-wrap justify-center gap-8 py-4">
                <PhoneFrame label="Home + mini player">
                  <MobileHome />
                </PhoneFrame>
                <PhoneFrame label="Player sheet">
                  <MobilePlayer />
                </PhoneFrame>
                <PhoneFrame label="Synced lyrics">
                  <MobileLyrics />
                </PhoneFrame>
              </div>
            </Spec>
          </div>
        </Section>

        {/* Screens */}
        <Section
          id="screens"
          eyebrow="Screens"
          title={`${SCREEN_COUNT} screens & states`}
          intro="Every screen opens on its own link with demo data, no login needed. Add ?theme=light to any link for the light version."
        >
          <div className="space-y-10">
            {SCREENS.map((g) => (
              <div key={g.group}>
                <p className="text-[13px] font-semibold text-[var(--k-muted)] mb-3">{g.group}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  {g.items.map((s) => (
                    <a
                      key={s.path}
                      href={s.path}
                      className="group rounded-2xl border border-[var(--k-line)] bg-[var(--k-surface)] overflow-hidden hover:border-[var(--k-track)] transition-colors"
                    >
                      <span className="block relative h-[110px] overflow-hidden">
                        <img src={s.img} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        <span className="absolute right-2.5 top-2.5 w-8 h-8 rounded-full bg-black/50 backdrop-blur flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                          <ArrowUpRight className="w-4 h-4" />
                        </span>
                      </span>
                      <span className="block px-3.5 py-3">
                        <span className="block text-[13px] font-semibold text-[var(--k-ink)] truncate">{s.name}</span>
                        <span className="block text-[11px] font-mono text-[var(--k-muted)] truncate mt-0.5">{s.path}</span>
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Section>
      </main>

      <footer className="border-t border-[var(--k-line)]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row gap-2 justify-between text-xs text-[var(--k-muted)]">
          <p>Kasatune UI Kit · Plus Jakarta Sans · Lucide icons</p>
          <p>Artists, songs and lyrics are fictional. Photos from Unsplash.</p>
        </div>
      </footer>
    </div>
  );
};
