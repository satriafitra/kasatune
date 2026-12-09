/**
 * TrackMenu: the "⋯" button on every song row.
 * Actions: add to queue, favorite, add to / remove from playlists, create a
 * playlist, open the artist. Actions come from TrackActionsContext so any list
 * can render <TrackMenu track={t} /> without prop drilling.
 *
 * The popover renders in a portal with fixed positioning, so scroll containers
 * (overflow: auto/hidden) never clip it.
 */

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, Heart, ListMusic, ListPlus, MoreHorizontal, Plus, Trash2, User } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import type { UserPlaylist } from '../hooks/usePlaylists';

export interface TrackActions {
  playlists: UserPlaylist[];
  addToPlaylist: (playlistId: string, track: BackendRadioheadTrack) => void;
  removeFromPlaylist: (playlistId: string, track: BackendRadioheadTrack) => void;
  createPlaylist: (name: string, firstTrack?: BackendRadioheadTrack) => string;
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: BackendRadioheadTrack) => void;
  addToQueue?: (track: BackendRadioheadTrack) => void;
  openArtist?: (artistName: string, track: BackendRadioheadTrack) => void;
}

export const TrackActionsContext = createContext<TrackActions | null>(null);

const MENU_WIDTH = 248;
const VIEWPORT_GAP = 8;

interface TrackMenuProps {
  track: BackendRadioheadTrack;
  /** Set when the list is a playlist: offers "Hapus dari playlist ini". */
  playlistId?: string | null;
  /** Keep the trigger visible (e.g. touch lists) instead of revealing it on row hover. */
  alwaysVisible?: boolean;
  size?: 'sm' | 'md';
}

export const TrackMenu: React.FC<TrackMenuProps> = ({ track, playlistId, alwaysVisible = false, size = 'md' }) => {
  const actions = useContext(TrackActionsContext);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'main' | 'playlists'>('main');
  const [newName, setNewName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; origin: string } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setView('main');
    setIsCreating(false);
    setNewName('');
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // Position against the trigger; flip above when there is no room below.
  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const place = () => {
      const r = triggerRef.current!.getBoundingClientRect();
      const menuH = menuRef.current?.offsetHeight || 260;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const left = Math.min(Math.max(VIEWPORT_GAP, r.right - MENU_WIDTH), vw - MENU_WIDTH - VIEWPORT_GAP);
      const below = r.bottom + 6;
      const fitsBelow = below + menuH <= vh - VIEWPORT_GAP;
      const top = fitsBelow ? below : Math.max(VIEWPORT_GAP, r.top - 6 - menuH);
      setPos({ top, left, origin: fitsBelow ? 'top right' : 'bottom right' });
    };
    place();
    const raf = requestAnimationFrame(place); // re-measure once the menu has its real height
    return () => cancelAnimationFrame(raf);
  }, [open, view, isCreating, actions?.playlists.length]);

  // Dismiss on outside click, Escape, scroll or resize.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close(true);
      }
    };
    const onScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) return;
      close();
    };
    const onResize = () => close();
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open, close]);

  // Move focus into the menu when it opens or switches view.
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      const menu = menuRef.current;
      // The name field wins while creating a playlist; otherwise the first item
      const first =
        menu?.querySelector<HTMLElement>('input') ||
        menu?.querySelector<HTMLElement>('[role="menuitem"], [role="menuitemcheckbox"]');
      first?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [open, view, isCreating]);

  if (!actions) return null;

  const liked = actions.isLiked(track.id);
  const containing = actions.playlists.filter((p) => p.tracks.some((t) => t.id === track.id));
  const currentPlaylist = playlistId ? actions.playlists.find((p) => p.id === playlistId) : null;

  const run = (fn: () => void) => () => {
    fn();
    close(true);
  };

  const onMenuKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemcheckbox"]') || []);
    if (items.length === 0) return;
    e.preventDefault();
    const idx = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'ArrowDown' ? (idx + 1) % items.length : (idx - 1 + items.length) % items.length;
    items[next]?.focus();
  };

  const submitNew = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    actions.createPlaylist(name, track);
    close(true);
  };

  const itemCls =
    'k-menu-item w-full flex items-center gap-3 px-3 h-10 rounded-lg text-left text-[13px] text-[var(--k-ink)] outline-none';
  const iconCls = 'w-4 h-4 flex-shrink-0 text-[var(--k-muted)]';
  const btnSize = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (open) close();
          else setOpen(true);
        }}
        className={`${alwaysVisible || open ? '' : 'k-reveal'} k-press k-icon-btn ${btnSize} rounded-full flex items-center justify-center flex-shrink-0 ${
          open ? 'text-[#FAFAFA] k-menu-open' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
        }`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More options for ${track.title}`}
        title="More options"
      >
        <MoreHorizontal className="w-[18px] h-[18px]" aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Options for ${track.title}`}
            onKeyDown={onMenuKeyDown}
            onClick={(e) => e.stopPropagation()}
            className="k-menu fixed z-[120] p-1.5 rounded-2xl bg-[var(--k-surface)] text-[var(--k-ink)] select-none"
            style={{
              width: MENU_WIDTH,
              top: pos?.top ?? -9999,
              left: pos?.left ?? -9999,
              transformOrigin: pos?.origin,
              visibility: pos ? 'visible' : 'hidden',
            }}
          >
            {/* Track header */}
            <div className="flex items-center gap-2.5 px-2.5 pt-1.5 pb-2.5 mb-1 border-b border-[var(--k-line)]">
              <div className="w-9 h-9 rounded-md overflow-hidden bg-[var(--k-hover)] flex-shrink-0">
                {track.coverUrl && <img src={track.coverUrl} alt="" width={36} height={36} className="w-full h-full object-cover" />}
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold truncate">{track.title}</p>
                <p className="text-[11px] text-[var(--k-muted)] truncate">{track.artist}</p>
              </div>
            </div>

            {view === 'main' ? (
              <>
                <button type="button" role="menuitem" className={itemCls} onClick={() => setView('playlists')}>
                  <ListMusic className={iconCls} aria-hidden="true" />
                  <span className="flex-1">Add to playlist</span>
                  {containing.length > 0 && (
                    <span className="text-[11px] tabular-nums text-[var(--k-muted)]">{containing.length}</span>
                  )}
                  <ChevronRight className="w-4 h-4 text-[var(--k-muted)]" aria-hidden="true" />
                </button>

                {currentPlaylist && (
                  <button
                    type="button"
                    role="menuitem"
                    className={`${itemCls} k-menu-danger`}
                    onClick={run(() => actions.removeFromPlaylist(currentPlaylist.id, track))}
                  >
                    <Trash2 className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                    <span className="flex-1 truncate">Remove from this playlist</span>
                  </button>
                )}

                {actions.addToQueue && (
                  <button type="button" role="menuitem" className={itemCls} onClick={run(() => actions.addToQueue!(track))}>
                    <ListPlus className={iconCls} aria-hidden="true" />
                    <span className="flex-1">Add to queue</span>
                  </button>
                )}

                <button type="button" role="menuitem" className={itemCls} onClick={run(() => actions.toggleLike(track))}>
                  <Heart className={`w-4 h-4 flex-shrink-0 ${liked ? 'text-[#FF5E2B] fill-[#FF5E2B]' : 'text-[var(--k-muted)]'}`} aria-hidden="true" />
                  <span className="flex-1">{liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}</span>
                </button>

                {actions.openArtist && (
                  <button
                    type="button"
                    role="menuitem"
                    className={itemCls}
                    onClick={run(() => actions.openArtist!(track.artist, track))}
                  >
                    <User className={iconCls} aria-hidden="true" />
                    <span className="flex-1 truncate">Go to artist</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button type="button" role="menuitem" className={`${itemCls} text-[var(--k-muted)]`} onClick={() => setView('main')}>
                  <ChevronLeft className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                  <span className="flex-1 font-medium text-[var(--k-ink)]">Add to playlist</span>
                </button>

                {isCreating ? (
                  <form onSubmit={submitNew} className="flex items-center gap-1.5 px-1.5 py-1.5">
                    <input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      maxLength={80}
                      placeholder="Playlist name"
                      aria-label="New playlist name"
                      className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[var(--k-hover)] border border-[var(--k-line)] text-[13px] text-[var(--k-ink)] placeholder:text-[var(--k-muted)] outline-none focus:border-[#FF5E2B]"
                    />
                    <button
                      type="submit"
                      disabled={!newName.trim()}
                      className="k-press h-9 px-3 rounded-lg bg-[#FF5E2B] text-[#050507] text-xs font-semibold disabled:opacity-40"
                    >
                      Create
                    </button>
                  </form>
                ) : (
                  <button type="button" role="menuitem" className={itemCls} onClick={() => setIsCreating(true)}>
                    <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 text-[#FF5E2B]">
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="flex-1 font-medium">New playlist</span>
                  </button>
                )}

                <div className="my-1 border-t border-[var(--k-line)]" />

                <div className="max-h-[232px] overflow-y-auto custom-scrollbar">
                  {actions.playlists.length === 0 ? (
                    <p className="px-3 py-3 text-xs text-[var(--k-muted)]">No playlists yet. Create one above.</p>
                  ) : (
                    actions.playlists.map((p) => {
                      const inIt = p.tracks.some((t) => t.id === track.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          role="menuitemcheckbox"
                          aria-checked={inIt}
                          className={itemCls}
                          onClick={() =>
                            inIt ? actions.removeFromPlaylist(p.id, track) : actions.addToPlaylist(p.id, track)
                          }
                          title={inIt ? `Remove from ${p.name}` : `Add to ${p.name}`}
                        >
                          <PlaylistThumb playlist={p} />
                          <span className="flex-1 min-w-0">
                            <span className="block truncate">{p.name}</span>
                            <span className="block text-[11px] text-[var(--k-muted)] tabular-nums">{p.tracks.length} {p.tracks.length === 1 ? 'song' : 'songs'}</span>
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                              inIt ? 'bg-[#FF5E2B] text-[#050507]' : 'border border-[var(--k-track)]'
                            }`}
                            aria-hidden="true"
                          >
                            {inIt && <Check className="w-3 h-3" strokeWidth={3} />}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>,
          document.body
        )}
    </>
  );
};

/** Small cover for a playlist: first song's artwork or a neutral icon. */
export const PlaylistThumb: React.FC<{ playlist: UserPlaylist; size?: number }> = ({ playlist, size = 32 }) => {
  const cover = playlist.coverUrl || playlist.tracks.find((t) => t.coverUrl)?.coverUrl;
  return (
    <span
      className="rounded-md overflow-hidden bg-[var(--k-hover)] flex items-center justify-center flex-shrink-0"
      style={{ width: size, height: size }}
    >
      {cover ? (
        <img src={cover} alt="" width={size} height={size} className="w-full h-full object-cover" />
      ) : (
        <ListMusic className="w-4 h-4 text-[var(--k-muted)]" aria-hidden="true" />
      )}
    </span>
  );
};
