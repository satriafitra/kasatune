/**
 * Navbar: wordmark, primary navigation, search with live results, account and
 * the settings entry point (Settings is its own page at /settings).
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Search, Settings, X, Heart, Loader2, LogOut } from 'lucide-react';
import { TrackMenu } from './TrackMenu';
import { KasatuneLogoIcon } from './KasatuneLogo';
import type { BackendRadioheadTrack } from '../api/backend';
import type { AuthUser } from '../utils/authStore';
import { isSameTrack } from '../api/liveSearch';
import type { AlbumFilterType } from './DiscordServerRail';

interface NavbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isFriendConnected?: boolean;
  onConnectFriendSpotify?: () => void;
  activeSection?: AlbumFilterType;
  onSelectSection?: (section: AlbumFilterType) => void;
  isSettingsActive?: boolean;
  onOpenSettings?: () => void;
  likedCount?: number;
  pinnedCount?: number;
  playlistCount?: number;
  /** Mobile full-screen search, controlled by the bottom nav */
  mobileSearchOpen?: boolean;
  onMobileSearchOpenChange?: (open: boolean) => void;
  tracks?: BackendRadioheadTrack[];
  liveTracks?: BackendRadioheadTrack[];
  isLoadingLive?: boolean;
  onSelectTrack?: (track: BackendRadioheadTrack) => void;
  activeTrackId?: string;
  isLikedTrack?: (trackId: string) => boolean;
  onToggleLikeTrack?: (track: BackendRadioheadTrack) => void;
  onAddToQueue?: (track: BackendRadioheadTrack) => void;
  authUser?: AuthUser | null;
  onAccountLogout?: () => void;
  onGoHome?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  searchQuery,
  onSearchChange,
  isFriendConnected = false,
  onConnectFriendSpotify = () => {},
  activeSection = 'home',
  onSelectSection = () => {},
  isSettingsActive = false,
  onOpenSettings,
  likedCount = 0,
  pinnedCount = 0,
  playlistCount = 0,
  mobileSearchOpen = false,
  onMobileSearchOpenChange,
  tracks = [],
  liveTracks = [],
  isLoadingLive = false,
  onSelectTrack,
  activeTrackId,
  isLikedTrack,
  onToggleLikeTrack,
  authUser,
  onAccountLogout,
  onGoHome,
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const isMobileSearchOpen = mobileSearchOpen;
  const setMobileSearchOpen = (open: boolean) => onMobileSearchOpenChange?.(open);
  const closeMobileSearchRef = useRef(setMobileSearchOpen);
  closeMobileSearchRef.current = setMobileSearchOpen;

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      // Clicks inside a song's "⋯" menu (rendered in a portal) keep the results open
      if (target instanceof Element && target.closest('.k-menu')) return;
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(target) &&
        (!mobileSearchRef.current || !mobileSearchRef.current.contains(target))
      ) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsDropdownOpen(true);
      } else if (e.key === 'Escape') {
        setIsDropdownOpen(false);
        closeMobileSearchRef.current(false);
        searchInputRef.current?.blur();
        mobileInputRef.current?.blur();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const localMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 1) return [];
    const isVanderSearch = q.includes('vander') || q.includes('vender');

    return (tracks || [])
      .filter((t) => {
        return (
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          (t.album && t.album.toLowerCase().includes(q)) ||
          (isVanderSearch &&
            (t.category === 'vander' ||
              t.artist.toLowerCase().includes('vander') ||
              t.artist.toLowerCase().includes('vender')))
        );
      })
      .slice(0, 12);
  }, [tracks, searchQuery]);

  const deduplicatedLiveMatches = useMemo(() => {
    const localIds = new Set(localMatches.map((t) => t.id));
    return (liveTracks || []).filter((lt) => !localIds.has(lt.id)).slice(0, 12);
  }, [liveTracks, localMatches]);

  const totalMatches = localMatches.length + deduplicatedLiveMatches.length;

  const formatDuration = (ms: number) => {
    if (!ms || ms <= 0) return '3:45';
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  const handleSelectSong = (track: BackendRadioheadTrack) => {
    onSelectTrack?.(track);
    setIsDropdownOpen(false);
    mobileInputRef.current?.blur();
  };

  const isPlaylistsActive =
    !isSettingsActive && (activeSection === 'playlists' || activeSection.startsWith('playlist-'));
  const isArtistsActive =
    !isSettingsActive &&
    !isPlaylistsActive &&
    (activeSection === 'artists' ||
      (activeSection !== 'home' && activeSection !== 'explore' && activeSection !== 'favorites' && activeSection !== 'friend'));

  const navItems: Array<{ label: string; short?: string; count?: number; current: boolean; onClick: () => void; accent?: boolean }> = [
    { label: 'Home', current: !isSettingsActive && activeSection === 'home', onClick: () => onSelectSection('home') },
    { label: 'Explore', current: !isSettingsActive && activeSection === 'explore', onClick: () => onSelectSection('explore') },
    {
      label: 'Liked Songs',
      short: 'Liked',
      count: likedCount,
      current: !isSettingsActive && activeSection === 'favorites',
      onClick: () => onSelectSection('favorites'),
    },
    {
      label: 'Playlists',
      count: playlistCount,
      current: isPlaylistsActive,
      onClick: () => onSelectSection('playlists'),
    },
    {
      label: 'Artists',
      count: pinnedCount,
      current: isArtistsActive,
      onClick: () => onSelectSection('artists'),
    },
    {
      label: 'Live Sync',
      short: 'Live',
      current: !isSettingsActive && activeSection === 'friend',
      onClick: onConnectFriendSpotify,
      accent: isFriendConnected,
    },
  ];

  return (
    <header className="relative w-full h-14 md:h-[64px] kasatune-glass border-x-0 border-t-0 rounded-none flex-shrink-0 z-40 select-none pt-[env(safe-area-inset-top)] box-content md:box-border md:pt-0">
      <div className="max-w-[1380px] mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 lg:gap-7 xl:gap-9 flex-shrink-0">
          <button
            type="button"
            onClick={onGoHome}
            className="k-press group flex items-center gap-2.5 flex-shrink-0 rounded-full py-1 text-left"
            title="Home"
          >
            <span className="transition-transform duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] group-hover:-rotate-6 group-hover:scale-110">
              <KasatuneLogoIcon size={26} />
            </span>
            <span className="font-bold text-[17px] md:text-[15px] text-[#FAFAFA] tracking-tight whitespace-nowrap">Kasatune</span>
          </button>

          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-3.5 lg:gap-5 xl:gap-7 text-[13px] font-medium">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                aria-current={item.current ? 'page' : undefined}
                className={`k-navlink py-1.5 whitespace-nowrap tabular-nums ${
                  item.current || item.accent ? 'text-[#FAFAFA]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
                }`}
              >
                {item.accent && (
                  <span aria-hidden="true" className="inline-block w-1.5 h-1.5 rounded-full bg-[#FF5E2B] mr-1.5 align-middle animate-pulse" />
                )}
                {item.short ? (
                  <>
                    <span className="lg:hidden">{item.short}</span>
                    <span className="hidden lg:inline">{item.label}</span>
                  </>
                ) : (
                  item.label
                )}
                {item.count ? <span className="hidden xl:inline"> {item.count}</span> : null}
              </button>
            ))}
          </nav>
        </div>

        {/* Right: Fluid Enlarged Full-Pill Search Bar + Account & Settings */}
        <div className="flex items-center justify-end gap-2.5 sm:gap-3.5 flex-1 min-w-0">
          {/* Desktop Full-Pill Enlarged Search Field Positioned on Right */}
          <div
            className="hidden md:flex flex-1 max-w-[380px] min-w-[120px] lg:min-w-[150px] xl:min-w-[190px] relative z-50"
            ref={searchContainerRef}
          >
            <div className="w-full relative flex items-center">
              <Search
                className="w-4 h-4 absolute left-4 text-[#8E8E93] pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setIsDropdownOpen(true);
                }}
                onFocus={() => {
                  if (searchQuery.trim().length >= 1) {
                    setIsDropdownOpen(true);
                  }
                }}
                placeholder="Search songs, artists, or albums..."
                aria-label="Search songs or artists"
                className="w-full h-10 pl-10 pr-9 rounded-full bg-white/[0.05] border border-white/[0.08] hover:border-white/[0.16] hover:bg-white/[0.07] focus:bg-white/[0.07] focus:border-[#FF5E2B]/70 focus:ring-4 focus:ring-[#FF5E2B]/10 text-[13px] text-[#FAFAFA] placeholder-[#8E8E93] focus:outline-none transition-all"
              />

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    setIsDropdownOpen(false);
                  }}
                  className="absolute right-3 text-[#8E8E93] hover:text-[#FAFAFA] p-1 rounded-full"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Glass Search Results Popover */}
            {isDropdownOpen && searchQuery.trim().length >= 1 && (
              <div className="k-page-in absolute top-full left-0 right-0 mt-2.5 bg-[#0C0C0F]/95 backdrop-blur-2xl border border-white/[0.08] rounded-2xl shadow-2xl z-50 overflow-hidden max-h-[440px] flex flex-col">
                <div className="px-4 py-2.5 border-b border-white/[0.06] flex items-center justify-between text-xs text-[#8E8E93]">
                  <span className="truncate">
                    {totalMatches} {totalMatches === 1 ? 'result' : 'results'} for <strong className="text-[#FAFAFA] font-medium">"{searchQuery}"</strong>
                  </span>
                  {isLoadingLive && <Loader2 className="w-3.5 h-3.5 text-[#FF5E2B] animate-spin flex-shrink-0" aria-hidden="true" />}
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                  {[...localMatches, ...deduplicatedLiveMatches].map((t) => {
                    const isActive = t.id === activeTrackId || isSameTrack(t, tracks.find((lt) => lt.id === activeTrackId));
                    const isLiked = isLikedTrack ? isLikedTrack(t.id) : false;

                    return (
                      <div
                        key={t.id}
                        className={`k-row group flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl ${
                          isActive ? 'bg-white/[0.08]' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSong(t)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-[#141418]">
                            <img
                              src={t.coverUrl}
                              alt={t.title}
                              width={40}
                              height={40}
                              className="w-full h-full object-cover kasatune-photo"
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                              }}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className={`text-xs font-semibold leading-snug break-words ${isActive ? 'text-[#FF5E2B]' : 'text-[#FAFAFA]'}`}>
                              {t.title}
                            </p>
                            <p className="text-[11px] text-[#8E8E93] leading-snug break-words mt-0.5">
                              {t.artist}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 flex-shrink-0">
                          {onToggleLikeTrack && (
                            <button
                              type="button"
                              onClick={() => onToggleLikeTrack(t)}
                              className={`k-press k-icon-btn w-7 h-7 rounded-full flex items-center justify-center ${isLiked ? 'text-[#FF5E2B]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'}`}
                              aria-label={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                            >
                              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#FF5E2B]' : ''}`} aria-hidden="true" />
                            </button>
                          )}
                          <TrackMenu track={t} size="sm" alwaysVisible />
                          <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] min-w-[34px] text-right">
                            {formatDuration(t.durationMs)}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {totalMatches === 0 && !isLoadingLive && (
                    <div className="py-10 px-4 text-center">
                      <p className="text-xs font-medium text-[#FAFAFA]">No results</p>
                      <p className="text-[11px] text-[#8E8E93] mt-1">Try a different song title or artist name.</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Desktop Account & Logout Trigger */}
          {authUser && (
            <div className="hidden lg:flex items-center gap-2.5 pl-1 flex-shrink-0">
              <div className="w-7 h-7 rounded-full overflow-hidden bg-[#1D1D22] flex items-center justify-center flex-shrink-0 border border-white/[0.08]">
                {authUser.avatarUrl ? (
                  <img
                    src={authUser.avatarUrl}
                    alt={authUser.name}
                    width={28}
                    height={28}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] font-semibold text-[#FAFAFA] uppercase">
                    {authUser.name.slice(0, 2)}
                  </span>
                )}
              </div>
              <span className="text-xs font-medium text-[#FAFAFA] whitespace-nowrap hidden xl:inline">
                {authUser.name}
              </span>
              {onAccountLogout && (
                <button
                  type="button"
                  onClick={onAccountLogout}
                  className="k-press k-icon-btn w-8 h-8 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-[#FF5E2B] flex-shrink-0"
                  title={`Log out (${authUser.email})`}
                  aria-label="Log out"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Mobile: avatar opens the account & settings page */}
          {authUser && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-current={isSettingsActive ? 'page' : undefined}
              aria-label="Account & settings"
              className={`md:hidden k-press w-9 h-9 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 bg-[#1D1D22] ring-2 ${
                isSettingsActive ? 'ring-[#FF5E2B]' : 'ring-transparent'
              }`}
            >
              {authUser.avatarUrl ? (
                <img src={authUser.avatarUrl} alt="" width={36} height={36} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <span className="text-[12px] font-semibold text-[#FAFAFA] uppercase">{authUser.name.slice(0, 2)}</span>
              )}
            </button>
          )}

          {/* Settings Trigger (Always available for Rekap Musik & Theme Switching) */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-current={isSettingsActive ? 'page' : undefined}
            className={`k-press k-icon-btn group w-9 h-9 md:w-8 md:h-8 rounded-full items-center justify-center flex-shrink-0 ${authUser ? 'hidden md:flex' : 'flex'} ${
              isSettingsActive ? 'text-[#FF5E2B]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
            }`}
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:rotate-90" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile search (full screen between the header and the bottom nav) */}
      {isMobileSearchOpen &&
        createPortal(
          <div
            ref={mobileSearchRef}
            role="search"
            className="md:hidden fixed inset-x-0 top-[calc(56px+env(safe-area-inset-top))] bottom-[calc(58px+env(safe-area-inset-bottom))] z-[38] bg-[var(--k-canvas)] text-[var(--k-ink)] flex flex-col k-fade-in"
          >
            <div className="flex items-center gap-2 px-3 pt-2 pb-3 flex-shrink-0">
              <div className="relative flex-1 flex items-center">
                <Search className="w-[18px] h-[18px] absolute left-3.5 text-[var(--k-muted)] pointer-events-none" aria-hidden="true" />
                <input
                  ref={mobileInputRef}
                  type="search"
                  inputMode="search"
                  enterKeyHint="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                  }}
                  placeholder="Songs, artists, or albums"
                  aria-label="Search songs or artists"
                  className="w-full h-11 pl-10 pr-10 rounded-xl bg-[var(--k-hover)] border border-[var(--k-line)] text-[15px] text-[var(--k-ink)] placeholder:text-[var(--k-muted)] focus:outline-none focus:border-[#FF5E2B]/70 [&::-webkit-search-cancel-button]:hidden"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      onSearchChange('');
                      mobileInputRef.current?.focus();
                    }}
                    className="absolute right-1 w-9 h-9 rounded-full flex items-center justify-center text-[var(--k-muted)]"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileSearchOpen(false)}
                className="h-11 px-2 text-[15px] font-medium text-[var(--k-ink)] flex-shrink-0"
              >
                Cancel
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-1.5 pb-24">
              {searchQuery.trim().length === 0 ? (
                <div className="px-4 pt-10 text-center">
                  <p className="text-[15px] font-semibold">What do you want to listen to?</p>
                  <p className="text-[13px] text-[var(--k-muted)] mt-1">Search for songs, artists, or albums.</p>
                </div>
              ) : (
                <>
                  {totalMatches > 0 && (
                    <p className="px-3 pt-1 pb-2 text-[13px] font-semibold text-[var(--k-muted)]">Songs</p>
                  )}
                  <ul>
                    {[...localMatches, ...deduplicatedLiveMatches].map((t) => {
                      const isActive = t.id === activeTrackId;
                      return (
                        <li key={t.id} className="flex items-center gap-1 pr-1">
                          <button
                            type="button"
                            onClick={() => handleSelectSong(t)}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left px-2 py-1.5 rounded-xl active:bg-[var(--k-hover)]"
                          >
                            <img
                              src={t.coverUrl}
                              alt=""
                              width={48}
                              height={48}
                              loading="lazy"
                              className="w-12 h-12 rounded-md object-cover flex-shrink-0 bg-[#141418]"
                            />
                            <span className="min-w-0 flex-1">
                              <span className={`block text-[15px] font-medium truncate ${isActive ? 'text-[#FF5E2B]' : ''}`}>{t.title}</span>
                              <span className="block text-[13px] text-[var(--k-muted)] truncate mt-0.5">
                                Song · {t.artist}
                              </span>
                            </span>
                          </button>
                          <TrackMenu track={t} alwaysVisible />
                        </li>
                      );
                    })}
                  </ul>
                  {isLoadingLive && (
                    <div className="flex items-center justify-center gap-2 py-5 text-[13px] text-[var(--k-muted)]">
                      <Loader2 className="w-4 h-4 animate-spin text-[#FF5E2B]" aria-hidden="true" />
                      Finding more songs…
                    </div>
                  )}
                  {totalMatches === 0 && !isLoadingLive && (
                    <div className="px-4 pt-10 text-center">
                      <p className="text-[15px] font-semibold">No results for “{searchQuery.trim()}”</p>
                      <p className="text-[13px] text-[var(--k-muted)] mt-1">Check the spelling or try different keywords.</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>,
          document.body
        )}

    </header>
  );
};
