/**
 * DiscordServerRail -> Obsidian Library Sidebar (Desktop)
 * Clean grouped navigation inspired by the left rail reference:
 * - Solid dark obsidian (#0D0D0F) with crisp active indicator & subtle hover transitions
 * - Bottom account card with logout trigger
 */

import React, { useState } from 'react';
import { Plus, X, Heart, Radio, Home, LogOut } from 'lucide-react';
import type { CustomPlaylistData } from '../hooks/useCustomPlaylist';
import type { AuthUser } from '../utils/authStore';
import { isValidImageUrl } from '../api/liveSearch';
import { AddAlbumModal, CATALOG_ALBUMS, type PinnedServerItem } from './AddAlbumModal';

export type AlbumFilterType =
  | 'home'
  | 'friend'
  | 'all'
  | 'favorites'
  | 'sheilaon7'
  | 'radiohead'
  | 'Pablo Honey'
  | 'The Bends'
  | 'OK Computer'
  | 'Kid A'
  | 'Amnesiac'
  | 'Hail to the Thief'
  | 'In Rainbows'
  | 'The King of Limbs'
  | 'A Moon Shaped Pool'
  | 'jkt48'
  | 'leserafim'
  | 'twice'
  | 'aespa'
  | 'h2h'
  | 'RUNW'
  | 'riskiinrahim'
  | 'vander'
  | 'playboicarti'
  | 'drake'
  | 'brunomars'
  | 'akumanoko'
  | string;

interface DiscordServerRailProps {
  activeAlbum: AlbumFilterType;
  onSelectAlbum: (album: AlbumFilterType, serverItem?: PinnedServerItem) => void;
  onRefreshBackend?: () => void;
  isBackendOnline?: boolean;
  customPlaylist?: CustomPlaylistData;
  likedCount?: number;
  isFriendConnected?: boolean;
  pinnedServers?: PinnedServerItem[];
  onTogglePin?: (server: PinnedServerItem) => void;
  onSelectAndPin?: (server: PinnedServerItem) => void;
  isAddModalOpenExternal?: boolean;
  onSetAddModalOpenExternal?: (open: boolean) => void;
  authUser?: AuthUser | null;
  onAccountLogout?: () => void;
}

export const DiscordServerRail: React.FC<DiscordServerRailProps> = ({
  activeAlbum,
  onSelectAlbum,
  customPlaylist,
  likedCount = 0,
  isFriendConnected = false,
  pinnedServers: controlledPinned,
  onTogglePin: controlledTogglePin,
  onSelectAndPin: controlledSelectAndPin,
  isAddModalOpenExternal,
  onSetAddModalOpenExternal,
  authUser,
  onAccountLogout,
}) => {
  const [internalAddModalOpen, setInternalAddModalOpen] = useState(false);

  const isAddModalOpen = isAddModalOpenExternal !== undefined ? isAddModalOpenExternal : internalAddModalOpen;
  const setIsAddModalOpen = onSetAddModalOpenExternal || setInternalAddModalOpen;

  const [internalPinnedServers, setInternalPinnedServers] = useState<PinnedServerItem[]>(() => {
    try {
      const saved = localStorage.getItem('kasatune_pinned_artists_v4');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => {
            if (typeof item === 'string') {
              const found = CATALOG_ALBUMS.find((c) => c.id === item);
              return (
                found || {
                  id: item,
                  name: item,
                  artist: item,
                  albumTitle: 'Popular Hits',
                  imageUrl: '/covers/radiohead.jpg',
                  type: 'artist',
                }
              );
            }
            return item;
          });
        }
      }
    } catch {}
    return [];
  });

  const pinnedServers = controlledPinned ?? internalPinnedServers;

  const handleTogglePin = (server: PinnedServerItem) => {
    if (controlledTogglePin) {
      controlledTogglePin(server);
      return;
    }
    setInternalPinnedServers((prev) => {
      const exists = prev.some((s) => s.id === server.id);
      const next = exists ? prev.filter((s) => s.id !== server.id) : [...prev, server];
      try {
        localStorage.setItem('kasatune_pinned_artists_v4', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleSelectAndPin = (server: PinnedServerItem) => {
    if (controlledSelectAndPin) {
      controlledSelectAndPin(server);
      setIsAddModalOpen(false);
      return;
    }
    setInternalPinnedServers((prev) => {
      if (!prev.some((s) => s.id === server.id)) {
        const next = [...prev, server];
        try {
          localStorage.setItem('kasatune_pinned_artists_v4', JSON.stringify(next));
        } catch {}
        return next;
      }
      return prev;
    });
    onSelectAlbum(server.id as AlbumFilterType, server);
    setIsAddModalOpen(false);
  };

  const playlistName =
    !customPlaylist?.name || customPlaylist.name === 'Lagu Favorit Saya'
      ? 'Favorit Saya'
      : customPlaylist.name;

  return (
    <>
      <nav
        aria-label="Navigasi Koleksi"
        className="w-[224px] xl:w-[240px] h-full bg-[#0D0D0F] border border-white/[0.08] rounded-2xl flex flex-col overflow-hidden select-none z-30 pb-[82px]"
      >
        {/* Top Library Shortcuts */}
        <div className="p-2.5 space-y-1 border-b border-white/[0.06] flex-shrink-0">
          <button
            type="button"
            onClick={() => onSelectAlbum('home')}
            className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2.5 text-left transition-colors ${
              activeAlbum === 'home'
                ? 'bg-white/[0.09] text-[#F5EBDD] font-semibold'
                : 'text-[#A69B8F] hover:bg-white/[0.04] hover:text-[#F5EBDD]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Home
                className={`w-4 h-4 flex-shrink-0 ${
                  activeAlbum === 'home' ? 'text-[#CE7F20]' : 'text-[#A69B8F]'
                }`}
                aria-hidden="true"
              />
              <span className="text-xs truncate">Beranda</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectAlbum('favorites')}
            className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2.5 text-left transition-colors ${
              activeAlbum === 'favorites'
                ? 'bg-white/[0.09] text-[#F5EBDD] font-semibold'
                : 'text-[#A69B8F] hover:bg-white/[0.04] hover:text-[#F5EBDD]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Heart
                className={`w-4 h-4 flex-shrink-0 text-[#CE7F20] ${
                  activeAlbum === 'favorites' ? 'fill-[#CE7F20]' : ''
                }`}
                aria-hidden="true"
              />
              <span className="text-xs truncate">{playlistName}</span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#847A70] flex-shrink-0">
              {likedCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectAlbum('friend')}
            className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2.5 text-left transition-colors ${
              activeAlbum === 'friend'
                ? 'bg-white/[0.09] text-[#F5EBDD] font-semibold'
                : 'text-[#A69B8F] hover:bg-white/[0.04] hover:text-[#F5EBDD]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Radio
                className={`w-4 h-4 flex-shrink-0 ${
                  isFriendConnected ? 'text-[#607938]' : 'text-[#A69B8F]'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs truncate leading-tight">Live Sync</p>
                <p className="text-[10px] text-[#847A70] truncate">
                  {isFriendConnected ? 'Terhubung' : 'Mode Mandiri'}
                </p>
              </div>
            </div>
          </button>
        </div>

        {/* Saved Artists Header */}
        <div className="px-3.5 pt-3.5 pb-2 flex items-center justify-between flex-shrink-0">
          <span className="text-[11px] font-semibold text-[#847A70]">
            Artis ({pinnedServers.length})
          </span>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="h-7 px-2.5 rounded-lg bg-[#CE7F20] hover:bg-[#E08E2B] text-[#060607] text-[11px] font-semibold flex items-center gap-1 transition-colors"
            title="Tambah artis ke koleksi"
          >
            <Plus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
            <span>Tambah</span>
          </button>
        </div>

        {/* Saved Artists Scrollable List */}
        <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1 custom-scrollbar">
          {pinnedServers.length === 0 ? (
            <div className="mx-1 mt-1 p-4 rounded-xl bg-[#141417] border border-white/[0.07] text-center space-y-2.5">
              <p className="text-[11px] text-[#A69B8F] leading-relaxed">
                Belum ada artis tersimpan.
              </p>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="w-full h-8 rounded-lg bg-[#CE7F20] hover:bg-[#E08E2B] text-[#060607] text-xs font-semibold transition-colors"
              >
                Cari Artis
              </button>
            </div>
          ) : (
            pinnedServers.map((server) => {
              const isActive = activeAlbum === server.id;
              return (
                <div
                  key={server.id}
                  className={`group px-2 py-1.5 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                    isActive
                      ? 'bg-white/[0.09] text-[#F5EBDD]'
                      : 'text-[#A69B8F] hover:bg-white/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectAlbum(server.id, server)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                  >
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#17171B] border border-white/[0.08] flex-shrink-0 relative flex items-center justify-center">
                      <span className="text-[10px] font-semibold text-[#A69B8F] uppercase select-none">
                        {server.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3) || 'M'}
                      </span>
                      {isValidImageUrl(server.imageUrl) && (
                        <img
                          src={server.imageUrl}
                          alt={server.name}
                          width={36}
                          height={36}
                          className="w-full h-full object-cover absolute inset-0 kasatune-photo"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-medium truncate leading-tight ${
                          isActive ? 'text-[#CE7F20] font-semibold' : 'text-[#F5EBDD]/90'
                        }`}
                      >
                        {server.name}
                      </p>
                      <p className="text-[10px] text-[#847A70] truncate mt-0.5">Artis</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTogglePin(server)}
                    className="p-1.5 rounded-lg text-[#847A70] hover:text-[#F5EBDD] flex-shrink-0 opacity-70 group-hover:opacity-100 transition-opacity"
                    title="Hapus dari koleksi"
                    aria-label={`Hapus ${server.name} dari koleksi`}
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom User Profile Strip matching Sidebar Reference */}
        {authUser && (
          <div className="p-2.5 border-t border-white/[0.06] flex items-center justify-between gap-2 bg-[#0A0A0C] flex-shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full overflow-hidden bg-[#53341A] border border-white/[0.1] flex items-center justify-center flex-shrink-0">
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
                  <span className="text-[10px] font-semibold text-[#F5EBDD] uppercase">
                    {authUser.name.slice(0, 2)}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#F5EBDD] truncate leading-tight">
                  {authUser.name}
                </p>
                <p className="text-[10px] text-[#847A70] truncate leading-tight">
                  {authUser.email}
                </p>
              </div>
            </div>
            {onAccountLogout && (
              <button
                type="button"
                onClick={onAccountLogout}
                className="p-1.5 rounded-lg text-[#847A70] hover:text-[#CE7F20] hover:bg-white/[0.05] transition-colors flex-shrink-0"
                title="Keluar akun"
                aria-label="Keluar akun"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </nav>

      {isAddModalOpenExternal === undefined && (
        <AddAlbumModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          pinnedServers={pinnedServers}
          onTogglePin={handleTogglePin}
          onSelectAndPin={handleSelectAndPin}
        />
      )}
    </>
  );
};
