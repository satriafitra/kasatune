/**
 * Navbar Component (Floating Minimal Top Bar)
 * Editorial Dark Minimalist header replacing the wide left sidebar:
 * - Translucent glass top surface (.kasatune-glass) seamlessly floating above unified canvas
 * - Typographic navigation links ONLY (Beranda, Favorit, Artis, Live Sync) without decorative icons
 * - Essential Search bar with keyboard shortcut & live/local popover
 * - Account control & Settings modal
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Search,
  Settings,
  X,
  Heart,
  Loader2,
  ListPlus,
  LogOut,
} from 'lucide-react';
import { KasatuneLogoIcon } from './KasatuneLogo';
import type { BackendRadioheadTrack } from '../api/backend';
import type { AuthUser } from '../utils/authStore';
import { isSameTrack } from '../api/liveSearch';
import type { AlbumFilterType } from './DiscordServerRail';

interface NavbarProps {
  isBackendOnline: boolean;
  onRefreshBackend: () => void;
  clientId: string;
  onSetClientId: (id: string) => void;
  isAuthenticated: boolean;
  onLogin: () => void;
  onLogout: () => void;
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  friendTrackTitle?: string;
  isFriendConnected?: boolean;
  onConnectFriendSpotify?: () => void;
  activeSection?: AlbumFilterType;
  onSelectSection?: (section: AlbumFilterType) => void;
  likedCount?: number;
  pinnedCount?: number;
  mobileView?: 'player' | 'lyrics' | 'queue' | 'sidebar';
  onSelectMobileView?: (view: 'player' | 'lyrics' | 'queue' | 'sidebar') => void;
  tracks?: BackendRadioheadTrack[];
  liveTracks?: BackendRadioheadTrack[];
  isLoadingLive?: boolean;
  onSelectTrack?: (track: BackendRadioheadTrack) => void;
  activeTrackId?: string;
  isPlaying?: boolean;
  isLikedTrack?: (trackId: string) => boolean;
  onToggleLikeTrack?: (track: BackendRadioheadTrack) => void;
  onAddToQueue?: (track: BackendRadioheadTrack) => void;
  authUser?: AuthUser | null;
  onAccountLogout?: () => void;
  onGoHome?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  clientId,
  onSetClientId,
  isAuthenticated,
  onLogout,
  searchQuery,
  onSearchChange,
  isFriendConnected = false,
  onConnectFriendSpotify = () => {},
  activeSection = 'home',
  onSelectSection = () => {},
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
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [tempClientId, setTempClientId] = useState(clientId);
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
        setIsSettingsOpen(false);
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

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onSetClientId(tempClientId);
    setIsSettingsOpen(false);
  };

  const currentRedirectUri = window.location.origin + window.location.pathname;

  const isArtistsActive =
    activeSection === 'artists' ||
    (activeSection !== 'home' && activeSection !== 'favorites' && activeSection !== 'friend');

  return (
    <header className="w-full px-3 sm:px-6 pt-3 pb-1 flex-shrink-0 z-40 select-none">
      <div className="max-w-[1340px] mx-auto h-[52px] kasatune-glass rounded-2xl px-3.5 sm:px-5 flex items-center justify-between gap-4">
        {/* Left: Wordmark + Pure Typographic Navigation (Zero Decorative Icons) */}
        <div className="flex items-center gap-6 min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2.5 flex-shrink-0 rounded-lg py-1 text-left"
            title="Beranda"
          >
            <KasatuneLogoIcon size={24} />
            <span className="font-bold text-sm text-[#FAFAFA] tracking-tight">
              Kasatune
            </span>
          </button>

          <nav aria-label="Navigasi Utama" className="hidden md:flex items-center gap-5 text-[13px]">
            <button
              type="button"
              onClick={() => onSelectSection('home')}
              className={`py-1 font-medium transition-colors ${
                activeSection === 'home'
                  ? 'text-[#FAFAFA]'
                  : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
            >
              Beranda
            </button>

            <button
              type="button"
              onClick={() => onSelectSection('favorites')}
              className={`py-1 font-medium transition-colors ${
                activeSection === 'favorites'
                  ? 'text-[#FAFAFA]'
                  : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
            >
              Favorit{likedCount > 0 ? ` (${likedCount})` : ''}
            </button>

            <button
              type="button"
              onClick={() => onSelectSection('artists')}
              className={`py-1 font-medium transition-colors ${
                isArtistsActive
                  ? 'text-[#FAFAFA]'
                  : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
            >
              Artis{pinnedCount > 0 ? ` (${pinnedCount})` : ''}
            </button>

            <button
              type="button"
              onClick={onConnectFriendSpotify}
              className={`py-1 font-medium transition-colors ${
                activeSection === 'friend' || isFriendConnected
                  ? 'text-[#FF6B35]'
                  : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
            >
              Live Sync
            </button>
          </nav>
        </div>

        {/* Center: Minimalist Search Field (Desktop) */}
        <div className="hidden md:flex flex-1 max-w-sm lg:max-w-md relative z-50" ref={searchContainerRef}>
          <div className="w-full relative flex items-center">
            <Search className="w-3.5 h-3.5 absolute left-3 text-[#8E8E93] pointer-events-none" aria-hidden="true" />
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
              placeholder="Cari lagu atau artis..."
              aria-label="Cari lagu atau artis"
              className="w-full h-8 pl-8 pr-12 rounded-xl bg-white/[0.04] border border-white/[0.06] focus:border-[#FF6B35]/60 text-xs text-[#FAFAFA] placeholder-[#8E8E93] focus:outline-none transition-colors"
            />

            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setIsDropdownOpen(false);
                }}
                className="absolute right-2.5 text-[#8E8E93] hover:text-[#FAFAFA] p-0.5"
                aria-label="Hapus pencarian"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : (
              <span className="hidden lg:inline-block absolute right-2.5 text-[10px] font-mono text-[#8E8E93]/70 pointer-events-none">
                Ctrl K
              </span>
            )}
          </div>

          {/* Glass Search Results Popover */}
          {isDropdownOpen && searchQuery.trim().length >= 1 && (
            <div className="absolute top-full left-0 right-0 mt-2.5 bg-[#0C0C0F]/95 backdrop-blur-2xl border border-white/[0.08] rounded-2xl shadow-2xl z-50 overflow-hidden max-h-[440px] flex flex-col">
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
                      className={`group flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl transition-colors ${
                        isActive ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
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
                          <p className={`text-xs font-semibold truncate ${isActive ? 'text-[#FF6B35]' : 'text-[#FAFAFA]'}`}>
                            {t.title}
                          </p>
                          <p className="text-[11px] text-[#8E8E93] truncate mt-0.5">
                            {t.artist}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        {onAddToQueue && (
                          <button
                            type="button"
                            onClick={() => onAddToQueue(t)}
                            className="p-1.5 rounded-lg text-[#8E8E93] hover:text-[#FAFAFA]"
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
                            className={`p-1.5 rounded-lg ${isLiked ? 'text-[#FF6B35]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'}`}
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

        {/* Right: Mobile Search/Settings + Desktop Account & Settings */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsMobileSearchOpen((prev) => !prev);
              setTimeout(() => mobileInputRef.current?.focus(), 100);
            }}
            className={`md:hidden w-10 h-10 rounded-xl flex items-center justify-center ${
              isMobileSearchOpen ? 'text-[#FF6B35]' : 'text-[#8E8E93]'
            }`}
            aria-label="Cari lagu"
          >
            {isMobileSearchOpen ? <X className="w-4 h-4" aria-hidden="true" /> : <Search className="w-4 h-4" aria-hidden="true" />}
          </button>

          {authUser && (
            <div className="hidden md:flex items-center gap-2.5 pr-1">
              <div className="w-6 h-6 rounded-full overflow-hidden bg-[#1D1D22] flex items-center justify-center flex-shrink-0">
                {authUser.avatarUrl ? (
                  <img
                    src={authUser.avatarUrl}
                    alt={authUser.name}
                    width={24}
                    height={24}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] font-semibold text-[#FAFAFA] uppercase">
                    {authUser.name.slice(0, 2)}
                  </span>
                )}
              </div>
              <span className="text-xs font-medium text-[#FAFAFA] max-w-[96px] truncate hidden lg:inline">
                {authUser.name}
              </span>
              {onAccountLogout && (
                <button
                  type="button"
                  onClick={onAccountLogout}
                  className="p-1.5 rounded-lg text-[#8E8E93] hover:text-[#FF6B35] transition-colors"
                  title={`Keluar (${authUser.email})`}
                  aria-label="Keluar akun"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {isAuthenticated ? (
            <button
              type="button"
              onClick={onLogout}
              className="hidden md:inline-flex px-2.5 py-1 rounded-lg text-xs text-[#8E8E93] hover:text-[#FAFAFA]"
            >
              Disconnect
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="w-9 h-9 md:w-8 md:h-8 rounded-lg text-[#8E8E93] hover:text-[#FAFAFA] flex items-center justify-center transition-colors"
              title="Pengaturan"
              aria-label="Pengaturan"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile Search Overlay Drawer */}
      {isMobileSearchOpen && (
        <div
          ref={mobileSearchRef}
          className="md:hidden fixed top-[68px] left-3 right-3 bg-[#0C0C0F]/95 backdrop-blur-2xl border border-white/[0.08] rounded-2xl p-3.5 z-50 shadow-2xl"
        >
          <div className="relative flex items-center">
            <Search className="w-4 h-4 absolute left-3 text-[#8E8E93] pointer-events-none" aria-hidden="true" />
            <input
              ref={mobileInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari lagu atau artis..."
              className="w-full h-10 pl-9 pr-9 rounded-xl bg-white/[0.05] border border-white/[0.08] text-sm text-[#FAFAFA] placeholder-[#8E8E93] focus:outline-none focus:border-[#FF6B35]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 text-[#8E8E93] p-1"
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
                      <p className="text-xs font-medium text-[#FAFAFA] truncate leading-tight">{t.title}</p>
                      <p className="text-[11px] text-[#8E8E93] truncate mt-0.5">{t.artist}</p>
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

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[90] flex items-center justify-center p-4">
          <div className="bg-[#0C0C0F]/95 border border-white/[0.08] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
              <h3 className="font-semibold text-base text-[#FAFAFA]">Pengaturan</h3>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA]"
                aria-label="Tutup pengaturan"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {authUser && (
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full overflow-hidden bg-[#1D1D22] flex items-center justify-center flex-shrink-0">
                    {authUser.avatarUrl ? (
                      <img
                        src={authUser.avatarUrl}
                        alt={authUser.name}
                        width={36}
                        height={36}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs font-semibold text-[#FAFAFA] uppercase">
                        {authUser.name.slice(0, 2)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#FAFAFA] truncate">{authUser.name}</p>
                    <p className="text-[11px] text-[#8E8E93] truncate">{authUser.email}</p>
                  </div>
                </div>
                {onAccountLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsOpen(false);
                      onAccountLogout();
                    }}
                    className="h-9 px-3 rounded-xl border border-white/[0.08] text-xs font-medium text-[#FAFAFA] flex items-center gap-1.5 flex-shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5 text-[#FF6B35]" aria-hidden="true" />
                    <span>Keluar</span>
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
              <div>
                <label htmlFor="spotify-cid" className="block text-[#8E8E93] font-medium mb-1.5">
                  Spotify Client ID (Opsional)
                </label>
                <input
                  id="spotify-cid"
                  type="text"
                  value={tempClientId}
                  onChange={(e) => setTempClientId(e.target.value)}
                  placeholder="Paste Spotify Client ID..."
                  className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-[#FAFAFA] focus:outline-none focus:border-[#FF6B35]"
                />
              </div>

              <div className="bg-white/[0.03] p-3 rounded-xl border border-white/[0.06] space-y-1 text-[#8E8E93]">
                <p className="font-medium text-[#FAFAFA]">Redirect URI</p>
                <code className="text-[11px] text-[#FF6B35] block select-all break-all">
                  {currentRedirectUri}
                </code>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="h-9 px-3 rounded-xl text-[#8E8E93] hover:text-[#FAFAFA]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-[#FF6B35] text-[#050507] font-semibold"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};
