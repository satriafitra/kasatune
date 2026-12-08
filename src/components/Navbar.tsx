/**
 * Navbar: wordmark, primary navigation, search with live results, account and
 * the settings entry point (Settings is its own page at /settings).
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, Settings, X, Heart, Loader2, ListPlus, LogOut } from 'lucide-react';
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
  tracks = [],
  liveTracks = [],
  isLoadingLive = false,
  onSelectTrack,
  activeTrackId,
  isLikedTrack,
  onToggleLikeTrack,
  onAddToQueue,
  authUser,
  onAccountLogout,
  onGoHome,
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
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
        setIsMobileSearchOpen(false);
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
    setIsMobileSearchOpen(false);
  };

  const isArtistsActive =
    !isSettingsActive &&
    (activeSection === 'artists' ||
      (activeSection !== 'home' && activeSection !== 'favorites' && activeSection !== 'friend'));

  const navItems: Array<{ label: string; current: boolean; onClick: () => void; accent?: boolean }> = [
    { label: 'Beranda', current: !isSettingsActive && activeSection === 'home', onClick: () => onSelectSection('home') },
    {
      label: likedCount > 0 ? `Favorit ${likedCount}` : 'Favorit',
      current: !isSettingsActive && activeSection === 'favorites',
      onClick: () => onSelectSection('favorites'),
    },
    {
      label: pinnedCount > 0 ? `Artis ${pinnedCount}` : 'Artis',
      current: isArtistsActive,
      onClick: () => onSelectSection('artists'),
    },
    {
      label: 'Live Sync',
      current: !isSettingsActive && activeSection === 'friend',
      onClick: onConnectFriendSpotify,
      accent: isFriendConnected,
    },
  ];

  return (
    <header className="w-full h-[64px] kasatune-glass border-x-0 border-t-0 rounded-none flex-shrink-0 z-40 select-none">
      <div className="max-w-[1380px] mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 lg:gap-9 flex-shrink-0">
          <button
            type="button"
            onClick={onGoHome}
            className="k-press group flex items-center gap-2.5 flex-shrink-0 rounded-full py-1 text-left"
            title="Beranda"
          >
            <span className="transition-transform duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] group-hover:-rotate-6 group-hover:scale-110">
              <KasatuneLogoIcon size={26} />
            </span>
            <span className="font-bold text-[15px] text-[#FAFAFA] tracking-tight whitespace-nowrap">Kasatune</span>
          </button>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-6 lg:gap-7 text-[13px] font-medium">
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
                  <span aria-hidden="true" className="inline-block w-1.5 h-1.5 rounded-full bg-[#FF6B35] mr-1.5 align-middle animate-pulse" />
                )}
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Right: Fluid Enlarged Full-Pill Search Bar + Account & Settings */}
        <div className="flex items-center justify-end gap-2.5 sm:gap-3.5 flex-1 min-w-0">
          {/* Desktop Full-Pill Enlarged Search Field Positioned on Right */}
          <div
            className="hidden md:flex flex-1 max-w-[380px] min-w-[190px] relative z-50"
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
                placeholder="Cari lagu, artis, atau album..."
                aria-label="Cari lagu atau artis"
                className="w-full h-10 pl-10 pr-9 rounded-full bg-white/[0.05] border border-white/[0.08] hover:border-white/[0.16] hover:bg-white/[0.07] focus:bg-white/[0.07] focus:border-[#FF6B35]/70 focus:ring-4 focus:ring-[#FF6B35]/10 text-[13px] text-[#FAFAFA] placeholder-[#8E8E93] focus:outline-none transition-all"
              />

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    setIsDropdownOpen(false);
                  }}
                  className="absolute right-3 text-[#8E8E93] hover:text-[#FAFAFA] p-1 rounded-full"
                  aria-label="Hapus pencarian"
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
                    {totalMatches} hasil untuk <strong className="text-[#FAFAFA] font-medium">"{searchQuery}"</strong>
                  </span>
                  {isLoadingLive && <Loader2 className="w-3.5 h-3.5 text-[#FF6B35] animate-spin flex-shrink-0" aria-hidden="true" />}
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
                            <p className={`text-xs font-semibold leading-snug break-words ${isActive ? 'text-[#FF6B35]' : 'text-[#FAFAFA]'}`}>
                              {t.title}
                            </p>
                            <p className="text-[11px] text-[#8E8E93] leading-snug break-words mt-0.5">
                              {t.artist}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 flex-shrink-0">
                          {onAddToQueue && (
                            <button
                              type="button"
                              onClick={() => onAddToQueue(t)}
                              className="k-press k-icon-btn w-7 h-7 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA]"
                              title="Tambah ke antrian"
                              aria-label={`Tambah ${t.title} ke antrian`}
                            >
                              <ListPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                          {onToggleLikeTrack && (
                            <button
                              type="button"
                              onClick={() => onToggleLikeTrack(t)}
                              className={`k-press k-icon-btn w-7 h-7 rounded-full flex items-center justify-center ${isLiked ? 'text-[#FF6B35]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'}`}
                              aria-label="Favorit"
                            >
                              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#FF6B35]' : ''}`} aria-hidden="true" />
                            </button>
                          )}
                          <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] min-w-[34px] text-right">
                            {formatDuration(t.durationMs)}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {totalMatches === 0 && !isLoadingLive && (
                    <div className="py-10 px-4 text-center">
                      <p className="text-xs font-medium text-[#FAFAFA]">Tidak ada hasil</p>
                      <p className="text-[11px] text-[#8E8E93] mt-1">Coba judul lagu atau nama penyanyi lain.</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => {
              setIsMobileSearchOpen((prev) => !prev);
              setTimeout(() => mobileInputRef.current?.focus(), 100);
            }}
            className={`md:hidden w-10 h-10 rounded-full flex items-center justify-center ${
              isMobileSearchOpen ? 'text-[#FF6B35] bg-white/[0.06]' : 'text-[#8E8E93]'
            }`}
            aria-label="Cari lagu"
          >
            {isMobileSearchOpen ? <X className="w-4 h-4" aria-hidden="true" /> : <Search className="w-4 h-4" aria-hidden="true" />}
          </button>

          {/* Desktop Account & Logout Trigger */}
          {authUser && (
            <div className="hidden md:flex items-center gap-2.5 pl-1 flex-shrink-0">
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
                  className="k-press k-icon-btn w-8 h-8 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-[#FF6B35] flex-shrink-0"
                  title={`Keluar (${authUser.email})`}
                  aria-label="Keluar akun"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Settings Trigger (Always available for Rekap Musik & Theme Switching) */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-current={isSettingsActive ? 'page' : undefined}
            className={`k-press k-icon-btn group w-9 h-9 md:w-8 md:h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
              isSettingsActive ? 'text-[#FF6B35]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
            }`}
            title="Pengaturan"
            aria-label="Pengaturan"
          >
            <Settings className="w-4 h-4 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:rotate-90" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile Search Overlay Drawer */}
      {isMobileSearchOpen && (
        <div
          ref={mobileSearchRef}
          className="md:hidden fixed top-[72px] left-3 right-3 bg-[#0C0C0F]/95 backdrop-blur-2xl border border-white/[0.08] rounded-3xl p-3.5 z-50 shadow-2xl"
        >
          <div className="relative flex items-center">
            <Search className="w-4 h-4 absolute left-4 text-[#8E8E93] pointer-events-none" aria-hidden="true" />
            <input
              ref={mobileInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari lagu, artis, atau album..."
              className="w-full h-11 pl-10 pr-10 rounded-full bg-white/[0.05] border border-white/[0.08] text-sm text-[#FAFAFA] placeholder-[#8E8E93] focus:outline-none focus:border-[#FF6B35]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-3 text-[#8E8E93] p-1"
                aria-label="Bersihkan"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {searchQuery.trim().length >= 1 && (
            <div className="mt-2.5 max-h-[52dvh] overflow-y-auto custom-scrollbar space-y-1">
              {[...localMatches, ...deduplicatedLiveMatches].map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2.5 p-2 rounded-xl hover:bg-white/[0.04]"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectSong(t)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                  >
                    <img
                      src={t.coverUrl}
                      alt=""
                      width={40}
                      height={40}
                      className="w-10 h-10 rounded-lg object-cover flex-shrink-0 bg-[#141418]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#FAFAFA] leading-snug break-words">{t.title}</p>
                      <p className="text-[11px] text-[#8E8E93] leading-snug break-words mt-0.5">{t.artist}</p>
                    </div>
                  </button>
                  {onAddToQueue && (
                    <button
                      type="button"
                      onClick={() => onAddToQueue(t)}
                      className="p-2 rounded-lg text-[#8E8E93]"
                      aria-label="Tambah ke antrian"
                    >
                      <ListPlus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}

              {totalMatches === 0 && (
                <div className="py-6 text-center text-xs text-[#8E8E93]">
                  {isLoadingLive ? 'Mencari...' : 'Tidak ada lagu ditemukan.'}
                </div>
              )}
            </div>
          )}
        </div>
      )}

    </header>
  );
};
