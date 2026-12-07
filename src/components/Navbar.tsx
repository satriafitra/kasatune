/**
 * Navbar Component (Floating Minimal Top Bar)
 * - Right-aligned full-pill enlarged Search Bar (no Ctrl+K badge) right beside account & settings controls
 * - Typographic navigation links (Beranda, Favorit, Artis, Live Sync)
 * - Structured Settings Modal with 3 menus: Rekap Musik (monthly listening stats), Tampilan (Dark/Light Mode), & Akun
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
  Sun,
  Moon,
  BarChart3,
  SlidersHorizontal,
  User as UserIcon,
  Check,
} from 'lucide-react';
import { KasatuneLogoIcon } from './KasatuneLogo';
import type { BackendRadioheadTrack } from '../api/backend';
import type { AuthUser } from '../utils/authStore';
import { isSameTrack } from '../api/liveSearch';
import type { AlbumFilterType } from './DiscordServerRail';

export type KasatuneTheme = 'dark' | 'light';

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
  theme?: KasatuneTheme;
  onChangeTheme?: (theme: KasatuneTheme) => void;
  listenedSeconds?: number;
  artistListeningSec?: Record<string, number>;
}

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatRecapHeadline(
  totalSeconds: number,
  monthName: string
): { main: string; value: string; suffix: string } {
  const safeSec = Math.max(0, Math.floor(totalSeconds));
  if (safeSec === 0) {
    return {
      main: 'Mulai putar lagu untuk mencatat durasi dengar di ',
      value: monthName,
      suffix: '.',
    };
  }
  if (safeSec < 60) {
    return {
      main: 'Kamu telah mendengarkan ',
      value: `${safeSec} detik`,
      suffix: ` di bulan ${monthName}.`,
    };
  }
  const mins = Math.floor(safeSec / 60);
  return {
    main: 'Kamu telah mendengarkan ',
    value: `${mins.toLocaleString('id-ID')} menit`,
    suffix: ` di bulan ${monthName}.`,
  };
}

function formatDurationBadge(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  if (safe < 60) return `${safe} dtk`;
  const mins = Math.floor(safe / 60);
  const remSec = safe % 60;
  return remSec > 0 && mins < 10 ? `${mins} mnt ${remSec} dtk` : `${mins.toLocaleString('id-ID')} mnt`;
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
  theme = 'dark',
  onChangeTheme,
  listenedSeconds = 0,
  artistListeningSec = {},
}) => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'recap' | 'appearance' | 'account'>('recap');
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

  const now = new Date();
  const year = now.getFullYear();
  const monthName = MONTHS_ID[now.getMonth()];
  const prevMonthName = MONTHS_ID[(now.getMonth() + 11) % 12];
  const nextMonthName = MONTHS_ID[(now.getMonth() + 1) % 12];
  const recapHeadline = formatRecapHeadline(listenedSeconds, monthName);

  const topListenedArtists = useMemo(() => {
    return Object.entries(artistListeningSec)
      .filter(([, sec]) => sec > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, sec]) => ({
        name: name
          .split(' ')
          .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
          .join(' '),
        seconds: sec,
      }));
  }, [artistListeningSec]);

  return (
    <header className="w-full h-[64px] kasatune-glass border-x-0 border-t-0 rounded-none flex-shrink-0 z-40 select-none">
      <div className="max-w-[1380px] mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-4">
        {/* Left: Wordmark + Pure Typographic Navigation (Non-wrapping, Zero Clipping) */}
        <div className="flex items-center gap-5 lg:gap-7 flex-shrink-0">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2.5 flex-shrink-0 rounded-full py-1 text-left"
            title="Beranda"
          >
            <KasatuneLogoIcon size={26} />
            <span className="font-bold text-[15px] text-[#FAFAFA] tracking-tight whitespace-nowrap">
              Kasatune
            </span>
          </button>

          <nav aria-label="Navigasi Utama" className="hidden md:flex items-center gap-5 lg:gap-6 text-[13px]">
            <button
              type="button"
              onClick={() => onSelectSection('home')}
              className={`relative py-1.5 whitespace-nowrap transition-colors ${
                activeSection === 'home'
                  ? 'text-[#FAFAFA] font-semibold'
                  : 'text-[#8E8E93] font-medium hover:text-[#FAFAFA]'
              }`}
            >
              Beranda
              {activeSection === 'home' && (
                <span className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#FF6B35]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectSection('favorites')}
              className={`relative py-1.5 whitespace-nowrap transition-colors ${
                activeSection === 'favorites'
                  ? 'text-[#FAFAFA] font-semibold'
                  : 'text-[#8E8E93] font-medium hover:text-[#FAFAFA]'
              }`}
            >
              Favorit{likedCount > 0 ? ` (${likedCount})` : ''}
              {activeSection === 'favorites' && (
                <span className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#FF6B35]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectSection('artists')}
              className={`relative py-1.5 whitespace-nowrap transition-colors ${
                isArtistsActive
                  ? 'text-[#FAFAFA] font-semibold'
                  : 'text-[#8E8E93] font-medium hover:text-[#FAFAFA]'
              }`}
            >
              Artis{pinnedCount > 0 ? ` (${pinnedCount})` : ''}
              {isArtistsActive && (
                <span className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#FF6B35]" />
              )}
            </button>

            <button
              type="button"
              onClick={onConnectFriendSpotify}
              className={`relative py-1.5 whitespace-nowrap transition-colors ${
                activeSection === 'friend' || isFriendConnected
                  ? 'text-[#FF6B35] font-semibold'
                  : 'text-[#8E8E93] font-medium hover:text-[#FAFAFA]'
              }`}
            >
              Live Sync
              {activeSection === 'friend' && (
                <span className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#FF6B35]" />
              )}
            </button>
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
                className="w-full h-10 pl-10 pr-9 rounded-full bg-white/[0.05] border border-white/[0.08] focus:border-[#FF6B35]/70 focus:ring-2 focus:ring-[#FF6B35]/20 text-[13px] text-[#FAFAFA] placeholder-[#8E8E93] focus:outline-none transition-all"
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
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-[#FF6B35] hover:bg-white/[0.06] transition-colors flex-shrink-0"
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
            onClick={() => setIsSettingsOpen(true)}
            className="w-9 h-9 md:w-8 md:h-8 rounded-full text-[#8E8E93] hover:text-[#FAFAFA] hover:bg-white/[0.06] flex items-center justify-center transition-colors flex-shrink-0"
            title="Pengaturan & Rekap Musik"
            aria-label="Pengaturan"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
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

      {/* Upgraded Settings Modal: Rekap Musik + Tampilan (Dark/Light) + Akun & Integrasi */}
      {isSettingsOpen && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[90] flex items-center justify-center p-4"
          onClick={() => setIsSettingsOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0C0C0F]/95 border border-white/[0.08] rounded-3xl max-w-lg w-full p-5 sm:p-6 space-y-5 shadow-2xl max-h-[88dvh] overflow-y-auto custom-scrollbar"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3.5">
              <h3 id="settings-modal-title" className="font-bold text-base text-[#FAFAFA] tracking-tight">
                Pengaturan
              </h3>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] hover:bg-white/[0.06] transition-colors"
                aria-label="Tutup pengaturan"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Settings Menu Tabs */}
            <div
              role="tablist"
              aria-label="Menu Pengaturan"
              className="grid grid-cols-3 p-1 rounded-2xl bg-white/[0.04] border border-white/[0.07] gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={settingsTab === 'recap'}
                onClick={() => setSettingsTab('recap')}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  settingsTab === 'recap'
                    ? 'bg-[#FF6B35] text-[#050507] shadow-sm'
                    : 'text-[#8E8E93] hover:text-[#FAFAFA]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Rekap Musik</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={settingsTab === 'appearance'}
                onClick={() => setSettingsTab('appearance')}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  settingsTab === 'appearance'
                    ? 'bg-[#FF6B35] text-[#050507] shadow-sm'
                    : 'text-[#8E8E93] hover:text-[#FAFAFA]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tampilan</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={settingsTab === 'account'}
                onClick={() => setSettingsTab('account')}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  settingsTab === 'account'
                    ? 'bg-[#FF6B35] text-[#050507] shadow-sm'
                    : 'text-[#8E8E93] hover:text-[#FAFAFA]'
                }`}
              >
                <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Akun</span>
              </button>
            </div>

            {/* TAB 1: REKAP MUSIK */}
            {settingsTab === 'recap' && (
              <div className="space-y-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.04] border border-white/[0.07] space-y-3">
                  <div className="flex items-center gap-4 text-[11px] font-medium">
                    <span className="text-[#8E8E93]/70">{prevMonthName.slice(0, 3)}</span>
                    <span className="text-[#FAFAFA] border-b border-[#FF6B35] pb-0.5 font-semibold">
                      {monthName.slice(0, 3)} {year}
                    </span>
                    <span className="text-[#8E8E93]/70">{nextMonthName.slice(0, 3)}</span>
                  </div>

                  <p className="text-xl sm:text-2xl font-medium text-[#8E8E93] tracking-tight leading-snug">
                    {recapHeadline.main}
                    <span className="font-bold text-[#FAFAFA]">{recapHeadline.value}</span>
                    {recapHeadline.suffix}
                  </p>
                </div>

                {/* Real Collection Metrics */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]">
                    <p className="text-[11px] text-[#8E8E93]">Artis Tersimpan</p>
                    <p className="text-xl font-bold text-[#FAFAFA] mt-0.5 tabular-nums">{pinnedCount}</p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]">
                    <p className="text-[11px] text-[#8E8E93]">Lagu Favorit</p>
                    <p className="text-xl font-bold text-[#FAFAFA] mt-0.5 tabular-nums">{likedCount}</p>
                  </div>
                </div>

                {/* Real Top Listened Artists This Month */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#FAFAFA]">Artis Paling Sering Didengar</p>
                  {topListenedArtists.length > 0 ? (
                    <div className="space-y-1.5">
                      {topListenedArtists.map((item, idx) => (
                        <div
                          key={item.name}
                          className="px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-xs font-mono font-bold text-[#FF6B35] w-4">
                              {idx + 1}
                            </span>
                            <span className="text-xs font-medium text-[#FAFAFA] break-words">
                              {item.name}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] flex-shrink-0">
                            {formatDurationBadge(item.seconds)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.06] text-xs text-[#8E8E93]">
                      Belum ada rekaman durasi artis bulan ini. Putar lagu di Kasatune untuk mulai mencatat rekap musikmu.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: TAMPILAN (MODE GELAP / MODE TERANG) */}
            {settingsTab === 'appearance' && (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[#FAFAFA]">Tema Aplikasi</p>
                  <p className="text-[11px] text-[#8E8E93] mt-0.5">
                    Pilih tampilan Mode Gelap (Obsidian) atau Mode Terang (Alabaster) yang paling nyaman untukmu.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Dark Mode Option */}
                  <button
                    type="button"
                    onClick={() => onChangeTheme?.('dark')}
                    aria-pressed={theme === 'dark'}
                    className={`group p-3.5 rounded-2xl border text-left transition-all space-y-3 ${
                      theme === 'dark'
                        ? 'border-[#FF6B35] bg-[#FF6B35]/10 ring-1 ring-[#FF6B35]/40'
                        : 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    {/* Visual Mini Swatch (Always dark preview) */}
                    <div className="kasatune-on-photo h-16 rounded-xl bg-[#07070A] border border-white/10 p-2.5 flex flex-col justify-between overflow-hidden relative">
                      <div
                        className="absolute -top-4 -right-4 w-14 h-14 rounded-full"
                        style={{ background: 'radial-gradient(circle, rgba(255,107,53,0.45), transparent 70%)' }}
                      />
                      <div className="flex items-center justify-between relative z-10">
                        <span className="w-8 h-1.5 rounded-full bg-white/80" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#FF6B35]" />
                      </div>
                      <div className="flex gap-1.5 relative z-10">
                        <span className="w-5 h-5 rounded-md bg-white/15" />
                        <span className="w-5 h-5 rounded-md bg-white/10" />
                        <span className="w-5 h-5 rounded-md bg-white/10" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Moon className="w-3.5 h-3.5 text-[#FF6B35]" aria-hidden="true" />
                        <span className="text-xs font-semibold text-[#FAFAFA]">Mode Gelap</span>
                      </div>
                      {theme === 'dark' && (
                        <span className="w-5 h-5 rounded-full bg-[#FF6B35] text-[#050507] flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Light Mode Option */}
                  <button
                    type="button"
                    onClick={() => onChangeTheme?.('light')}
                    aria-pressed={theme === 'light'}
                    className={`group p-3.5 rounded-2xl border text-left transition-all space-y-3 ${
                      theme === 'light'
                        ? 'border-[#FF6B35] bg-[#FF6B35]/10 ring-1 ring-[#FF6B35]/40'
                        : 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    {/* Visual Mini Swatch (Always light preview) */}
                    <div className="kasatune-on-photo h-16 rounded-xl bg-[#F6F4EF] border border-black/10 p-2.5 flex flex-col justify-between overflow-hidden relative">
                      <div
                        className="absolute -top-4 -right-4 w-14 h-14 rounded-full"
                        style={{ background: 'radial-gradient(circle, rgba(255,107,53,0.35), transparent 70%)' }}
                      />
                      <div className="flex items-center justify-between relative z-10">
                        <span className="w-8 h-1.5 rounded-full bg-[#151519]/80" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#FF6B35]" />
                      </div>
                      <div className="flex gap-1.5 relative z-10">
                        <span className="w-5 h-5 rounded-md bg-black/10" />
                        <span className="w-5 h-5 rounded-md bg-black/10" />
                        <span className="w-5 h-5 rounded-md bg-black/10" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Sun className="w-3.5 h-3.5 text-[#FF6B35]" aria-hidden="true" />
                        <span className="text-xs font-semibold text-[#FAFAFA]">Mode Terang</span>
                      </div>
                      {theme === 'light' && (
                        <span className="w-5 h-5 rounded-full bg-[#FF6B35] text-[#050507] flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: AKUN & INTEGRASI */}
            {settingsTab === 'account' && (
              <div className="space-y-4">
                {authUser && (
                  <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-[#1D1D22] flex items-center justify-center flex-shrink-0">
                        {authUser.avatarUrl ? (
                          <img
                            src={authUser.avatarUrl}
                            alt={authUser.name}
                            width={40}
                            height={40}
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
                        <p className="text-xs font-semibold text-[#FAFAFA] break-words">{authUser.name}</p>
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
                        className="h-9 px-3.5 rounded-xl border border-white/[0.08] text-xs font-medium text-[#FAFAFA] hover:border-[#FF6B35]/60 flex items-center gap-1.5 flex-shrink-0 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5 text-[#FF6B35]" aria-hidden="true" />
                        <span>Keluar</span>
                      </button>
                    )}
                  </div>
                )}

                {isAuthenticated && (
                  <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
                    <div>
                      <p className="text-xs font-semibold text-[#FAFAFA]">Spotify Live Sync</p>
                      <p className="text-[11px] text-[#8E8E93]">Terhubung ke akun Spotify</p>
                    </div>
                    <button
                      type="button"
                      onClick={onLogout}
                      className="h-8 px-3 rounded-xl border border-white/[0.08] text-xs text-[#8E8E93] hover:text-[#FAFAFA]"
                    >
                      Putuskan
                    </button>
                  </div>
                )}

                <form onSubmit={handleSaveSettings} className="space-y-3.5 text-xs">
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
                      className="w-full h-10 px-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-[#FAFAFA] focus:outline-none focus:border-[#FF6B35]"
                    />
                  </div>

                  <div className="bg-white/[0.03] p-3 rounded-xl border border-white/[0.06] space-y-1 text-[#8E8E93]">
                    <p className="font-medium text-[#FAFAFA]">Redirect URI</p>
                    <code className="text-[11px] text-[#FF6B35] block select-all break-all">
                      {currentRedirectUri}
                    </code>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsSettingsOpen(false)}
                      className="h-9 px-3.5 rounded-xl text-[#8E8E93] hover:text-[#FAFAFA]"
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
            )}
          </div>
        </div>
      )}
    </header>
  );
};
