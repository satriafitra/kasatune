/**
 * TopBar: the page words, quick search with live results, and the account menu.
 * On phones the words sit on the front edge of the deck (see Lip), so the search
 * field takes their place. Explore has its own, larger search field.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, LogOut, Search, Settings, X } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import { isSameTrack } from '../api/liveSearch';
import type { AuthUser } from '../utils/authStore';
import { matchLevel, rankSongs } from '../utils/searchRank';
import { StateMessage } from './Feedback';
import { KasatuneMark } from './KasatuneLogo';
import { TrackRow } from './TrackRow';

export type NavId = 'home' | 'explore' | 'collection' | 'live';
export const NAV: Array<{ id: NavId; label: string; short?: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'explore', label: 'Explore' },
  { id: 'collection', label: 'Collection' },
  { id: 'live', label: 'Live Sync', short: 'Live' },
];

/** The page words as links; the current one is wide and carries the dot. */
export const NavWords: React.FC<{ current: NavId | null; onGo: (id: NavId) => void; isLive: boolean; className: string; short?: boolean }> = ({ current, onGo, isLive, className, short }) => (
  <nav aria-label="Main" className={className}>
    {NAV.map((n) => (
      <button key={n.id} type="button" onClick={() => onGo(n.id)} aria-current={current === n.id ? 'page' : undefined} className="tab">
        {(short && n.short) || n.label}
        {n.id === 'live' && isLive && current !== 'live' && <span className="k-live-dot inline-block ml-1.5 align-middle" aria-label="on" />}
      </button>
    ))}
  </nav>
);

export const Avatar: React.FC<{ user: Pick<AuthUser, 'name' | 'avatarUrl'>; className?: string }> = ({ user, className = '' }) => (
  <span className={`avatar ${className}`}>{user.avatarUrl ? <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" /> : user.name.slice(0, 2)}</span>
);

interface TopBarProps {
  isPhone: boolean;
  current: NavId | null;
  onGo: (id: NavId) => void;
  isLive: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  tracks: BackendRadioheadTrack[];
  /** Songs the listener saved or played. */
  ownTracks: BackendRadioheadTrack[];
  liveTracks: BackendRadioheadTrack[];
  isLoadingLive: boolean;
  hasLiveError: boolean;
  onRetryLive: () => void;
  onSelectTrack: (track: BackendRadioheadTrack) => void;
  activeTrack: BackendRadioheadTrack;
  isPlaying: boolean;
  isLikedTrack: (trackId: string) => boolean;
  onToggleLikeTrack: (track: BackendRadioheadTrack) => void;
  authUser: AuthUser;
  onOpenSettings: () => void;
  onLogout: () => void;
}

export const TopBar: React.FC<TopBarProps> = (props) => {
  const { isPhone, current, onGo, isLive, authUser, onOpenSettings, onLogout } = props;
  const hasSearch = !isPhone || current !== 'explore';
  return (
    <header className="topbar pt-[env(safe-area-inset-top)] md:pt-0">
      <div>
        {isPhone ? (
          <button type="button" onClick={() => onGo('home')} className="k-press flex items-center gap-2.5 rounded-[4px]" aria-label="Kasatune, go to Home">
            <KasatuneMark className="h-[18px]" dot="var(--k-accent)" />
            {!hasSearch && <span className="font-extrabold text-[1.0625rem] tracking-[-0.03em] [font-stretch:var(--k-wide)]">Kasatune</span>}
          </button>
        ) : (
          <NavWords current={current} onGo={onGo} isLive={isLive} className="tabs flex-shrink-0" />
        )}
        <div className="flex items-center justify-end gap-3 min-w-0 flex-1">
          {hasSearch && <QuickSearch {...props} />}
          <AccountMenu user={authUser} onOpenSettings={onOpenSettings} onLogout={onLogout} />
        </div>
      </div>
    </header>
  );
};

const QuickSearch: React.FC<TopBarProps> = ({
  isPhone,
  searchQuery,
  onSearchChange,
  tracks,
  ownTracks,
  liveTracks,
  isLoadingLive,
  hasLiveError,
  onRetryLive,
  onSelectTrack,
  activeTrack,
  isPlaying,
  isLikedTrack,
  onToggleLikeTrack,
}) => {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const query = searchQuery.trim();

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Element;
      // Clicks inside a song's "⋯" menu (rendered in a portal) keep the results open
      if (target.closest?.('.k-menu') || boxRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
        if (document.activeElement === inputRef.current) inputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Own songs and the catalogue answer while typing, the online answer joins them
  const matches = useMemo(() => {
    if (query.length < 1) return [];
    const fits = (t: BackendRadioheadTrack) => matchLevel(query, t) >= 1;
    return rankSongs(query, [{ songs: ownTracks.filter(fits), bonus: 0.35 }, { songs: tracks.filter(fits), bonus: 0.3 }, { songs: liveTracks }], 50);
  }, [tracks, ownTracks, liveTracks, query]);

  // What the result list says when there is nothing (more) to show
  const notice = isLoadingLive ? null : hasLiveError ? (
    <StateMessage
      error
      className="p-4"
      title="Couldn’t search online"
      message={matches.length > 0 ? 'Only songs from the Kasatune catalogue are shown.' : 'Check your connection, then try again.'}
      action={{ label: 'Try again', onClick: onRetryLive }}
    />
  ) : matches.length === 0 ? (
    <StateMessage className="p-4" title={`No results for “${query}”`} message="Check the spelling or try different keywords." />
  ) : null;

  return (
    <div ref={boxRef} className="quick-search" role="search">
      <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" aria-hidden="true" />
      <input
        ref={inputRef}
        type="text"
        value={searchQuery}
        onChange={(e) => {
          onSearchChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => query && setOpen(true)}
        placeholder="Find a song"
        aria-label="Find songs, artists or albums"
        className="field"
      />
      {searchQuery ? (
        <button
          type="button"
          onClick={() => {
            onSearchChange('');
            setOpen(false);
            inputRef.current?.focus();
          }}
          className="icon-btn !absolute right-0.5 top-0.5"
          aria-label="Clear search"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      ) : isPhone ? null : (
        <kbd className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-muted font-[inherit] pointer-events-none">Ctrl K</kbd>
      )}

      {open && query && (
        <div className="search-pop">
          <div className="px-4 pt-3.5 pb-2 flex items-center justify-between gap-3 text-[13px] text-muted flex-shrink-0" role="status">
            <span className="truncate">
              {matches.length} {matches.length === 1 ? 'song' : 'songs'} for “{query}”
            </span>
            {isLoadingLive && <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" aria-label="Searching online" />}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto pl-4 pr-2 pb-2">
            <ul>
              {matches.map((t) => (
                <TrackRow
                  key={t.id}
                  track={t}
                  index={-1}
                  isActive={isSameTrack(t, activeTrack)}
                  isPlaying={isPlaying}
                  isLiked={isLikedTrack(t.id)}
                  onToggleLike={() => onToggleLikeTrack(t)}
                  onPlay={() => {
                    onSelectTrack(t);
                    setOpen(false);
                  }}
                />
              ))}
            </ul>
            {notice}
          </div>
        </div>
      )}
    </div>
  );
};

const AccountMenu: React.FC<{ user: AuthUser; onOpenSettings: () => void; onLogout: () => void }> = ({ user, onOpenSettings, onLogout }) => {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    boxRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onDown = (e: PointerEvent) => !boxRef.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = [...(boxRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || [])];
        items[(items.indexOf(document.activeElement as HTMLElement) + 1) % items.length]?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={boxRef} className="relative flex-shrink-0">
      <button ref={triggerRef} type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label="Your account" className="k-press rounded-full block">
        <Avatar user={user} />
      </button>
      {open && (
        <div role="menu" aria-label="Your account" className="k-menu absolute right-0 top-[calc(100%+0.5rem)] z-[60] w-[236px] p-1.5">
          <div className="px-3 pt-2 pb-3 min-w-0">
            <p className="font-bold text-[0.9375rem] truncate">{user.name}</p>
            <p className="text-xs text-muted truncate">{user.email}</p>
          </div>
          <button type="button" role="menuitem" onClick={run(onOpenSettings)} className="k-menu-item">
            <Settings className="w-4 h-4 text-muted" aria-hidden="true" />
            Settings
          </button>
          <button type="button" role="menuitem" onClick={run(onLogout)} className="k-menu-item">
            <LogOut className="w-4 h-4 text-muted" aria-hidden="true" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
};
