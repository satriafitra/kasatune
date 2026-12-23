/**
 * SettingsPage: a full page at /settings (replaces the old settings modal).
 * Sections: Rekap Musik, Tampilan, Pemutaran & Cache, Akun.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  HardDrive,
  LogOut,
  Moon,
  Palette,
  Sun,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import type { AuthUser } from '../utils/authStore';
import { clearAudioCache, getAudioCacheStats, subscribeMediaCache } from '../utils/mediaCache';
import { clearMusicApiCache } from '../api/musicApi';
import { ConfirmDialog, toast, type ConfirmRequest } from './Feedback';

export type KasatuneTheme = 'dark' | 'light';
type SectionId = 'recap' | 'appearance' | 'playback' | 'account';

interface SettingsPageProps {
  authUser: AuthUser;
  theme: KasatuneTheme;
  onChangeTheme: (theme: KasatuneTheme) => void;
  listenedSeconds: number;
  artistListeningSec: Record<string, number>;
  likedCount: number;
  pinnedCount: number;
  isSpotifyConnected: boolean;
  onDisconnectSpotify: () => void;
  spotifyClientId: string;
  onSetSpotifyClientId: (id: string) => void;
  onLogout: () => void;
  onBack: () => void;
}


const SECTIONS: Array<{ id: SectionId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'recap', label: 'Music recap', icon: BarChart3 },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'playback', label: 'Playback & cache', icon: HardDrive },
  { id: 'account', label: 'Account', icon: UserIcon },
];

function formatMinutes(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  if (safe < 60) return `${safe} sec`;
  const mins = Math.floor(safe / 60);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  return `${hours} hr ${mins % 60} min`;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return '–';
  if (bytes < 1024 * 1024) return `${Math.max(0, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`rounded-2xl border border-white/[0.07] bg-white/[0.03] ${className}`}>{children}</div>
);

const SectionHeader: React.FC<{ title: string; description: string }> = ({ title, description }) => (
  <div className="space-y-1 mb-5">
    <h2 className="text-lg font-semibold text-[#FAFAFA] tracking-tight">{title}</h2>
    <p className="text-[13px] text-[#8E8E93] leading-relaxed">{description}</p>
  </div>
);

export const SettingsPage: React.FC<SettingsPageProps> = ({
  authUser,
  theme,
  onChangeTheme,
  listenedSeconds,
  artistListeningSec,
  likedCount,
  pinnedCount,
  isSpotifyConnected,
  onDisconnectSpotify,
  spotifyClientId,
  onSetSpotifyClientId,
  onLogout,
  onBack,
}) => {
  const [active, setActive] = useState<SectionId>(() => {
    const hash = window.location.hash.replace('#', '') as SectionId;
    return SECTIONS.some((s) => s.id === hash) ? hash : 'recap';
  });
  const [clientIdDraft, setClientIdDraft] = useState(spotifyClientId);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [cacheStats, setCacheStats] = useState<{ tracks: number; bytes: number | null; quota: number | null } | null>(null);
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    window.history.replaceState(window.history.state, '', `/settings#${active}`);
  }, [active]);

  useEffect(() => {
    const onHash = () => {
      const hash = window.location.hash.replace('#', '') as SectionId;
      if (SECTIONS.some((sec) => sec.id === hash)) setActive(hash);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    let alive = true;
    const refresh = () =>
      getAudioCacheStats().then((s) => {
        if (alive) setCacheStats(s);
      });
    refresh();
    const unsub = subscribeMediaCache(refresh);
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  const clearCache = async () => {
    setIsClearing(true);
    try {
      await Promise.all([clearAudioCache(), clearMusicApiCache()]);
      setCacheStats(await getAudioCacheStats());
      toast('Cache cleared');
    } catch {
      toast('Couldn’t clear the cache', { tone: 'error', action: { label: 'Try again', onClick: () => void clearCache() } });
    } finally {
      setIsClearing(false);
    }
  };

  const topArtists = useMemo(
    () =>
      Object.entries(artistListeningSec)
        .filter(([, sec]) => sec > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, seconds]) => ({
          name: name.replace(/\b\p{L}/gu, (c) => c.toUpperCase()),
          seconds,
        })),
    [artistListeningSec]
  );
  const maxArtistSec = topArtists[0]?.seconds || 1;

  const renderSection = () => {
    switch (active) {
      case 'recap':
        return (
          <section aria-labelledby="settings-recap">
            <SectionHeader title="Music recap" description="Your listening on this device so far. Only time spent actually playing songs counts." />
            <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-6">
              <Card className="p-3.5 sm:p-5">
                <p className="text-[11px] sm:text-xs text-[#8E8E93] leading-snug">Total listened</p>
                <p className="text-[22px] sm:text-3xl font-bold text-[#FAFAFA] tracking-tight tabular-nums leading-tight mt-1">{formatMinutes(listenedSeconds)}</p>
              </Card>
              <Card className="p-3.5 sm:p-5">
                <p className="text-[11px] sm:text-xs text-[#8E8E93] leading-snug">Saved artists</p>
                <p className="text-[22px] sm:text-3xl font-bold text-[#FAFAFA] tracking-tight tabular-nums leading-tight mt-1">{pinnedCount}</p>
              </Card>
              <Card className="p-3.5 sm:p-5">
                <p className="text-[11px] sm:text-xs text-[#8E8E93] leading-snug">Liked songs</p>
                <p className="text-[22px] sm:text-3xl font-bold text-[#FAFAFA] tracking-tight tabular-nums leading-tight mt-1">{likedCount}</p>
              </Card>
            </div>

            <h3 id="settings-recap" className="text-sm font-semibold text-[#FAFAFA] mb-3">Top artists</h3>
            {topArtists.length > 0 ? (
              <ol className="space-y-1">
                {topArtists.map((a, idx) => (
                  <li key={a.name} className="k-row rounded-xl px-3 py-2.5 flex items-center gap-4">
                    <span className="w-5 text-[13px] tabular-nums text-[#8E8E93]">{idx + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-[#FAFAFA] truncate">{a.name}</span>
                        <span className="text-xs tabular-nums text-[#8E8E93] flex-shrink-0">{formatMinutes(a.seconds)}</span>
                      </div>
                      <div className="mt-2 h-1 rounded-full bg-[var(--k-track)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#FF5E2B] transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                          style={{ width: `${Math.max(4, (a.seconds / maxArtistSec) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <Card className="p-5 text-[13px] text-[#8E8E93]">No data yet. Play a few songs and your recap will show up here.</Card>
            )}
          </section>
        );

      case 'appearance':
        return (
          <section>
            <SectionHeader title="Appearance" description="Pick the theme that’s easiest on your eyes. Your choice is saved on this device." />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
              {([
                { id: 'dark', label: 'Dark', icon: Moon, canvas: '#07070A', bar: 'bg-white/80', block: 'bg-white/15', border: 'border-white/10' },
                { id: 'light', label: 'Light', icon: Sun, canvas: '#F6F4EF', bar: 'bg-[#151519]/80', block: 'bg-black/10', border: 'border-black/10' },
              ] as const).map((opt) => {
                const selected = theme === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeTheme(opt.id)}
                    aria-pressed={selected}
                    className={`k-card k-press group text-left rounded-2xl border p-3 ${
                      selected ? 'border-[#FF5E2B] bg-[#FF5E2B]/[0.06]' : 'border-white/[0.08] hover:border-white/[0.16]'
                    }`}
                  >
                    <div
                      className={`k-card-art kasatune-on-photo h-28 rounded-xl border ${opt.border} p-3 flex flex-col justify-between overflow-hidden`}
                      style={{ backgroundColor: opt.canvas }}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`w-14 h-1.5 rounded-full ${opt.bar}`} />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#FF5E2B]" />
                      </div>
                      <div className="flex gap-2">
                        <span className={`w-10 h-10 rounded-lg ${opt.block}`} />
                        <span className={`w-10 h-10 rounded-lg ${opt.block}`} />
                        <span className={`w-10 h-10 rounded-lg ${opt.block}`} />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 px-1">
                      <span className="flex items-center gap-2 text-sm font-medium text-[#FAFAFA]">
                        <Icon className="w-4 h-4 text-[#8E8E93]" aria-hidden="true" />
                        {opt.label}
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center transition-all duration-300 ${
                          selected ? 'bg-[#FF5E2B] text-[#050507] scale-100' : 'border border-white/[0.16] scale-90'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        );

      case 'playback': {
        const usage = cacheStats?.bytes ?? null;
        const quota = cacheStats?.quota ?? null;
        const usagePct = usage !== null && quota ? Math.min(100, (usage / quota) * 100) : 0;
        return (
          <section>
            <SectionHeader
              title="Playback & cache"
              description="Songs you’ve played are stored on your device, so replaying or switching songs doesn’t need another download."
            />
            <Card className="p-5 space-y-4 max-w-2xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[#FAFAFA]">Songs saved on this device</p>
                  <p className="text-[13px] text-[#8E8E93] mt-0.5">
                    {cacheStats ? `${cacheStats.tracks} ${cacheStats.tracks === 1 ? 'song' : 'songs'} · ${formatBytes(usage)} used` : 'Calculating…'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isClearing || !cacheStats || cacheStats.tracks === 0}
                  onClick={() =>
                    setConfirmRequest({
                      title: 'Clear the cache?',
                      message: 'Songs and charts saved on this device are removed and download again when you need them. Your playlists, liked songs and stats stay.',
                      confirmLabel: 'Clear cache',
                      danger: true,
                      onConfirm: () => void clearCache(),
                    })
                  }
                  className="k-press h-9 px-3.5 rounded-full border border-white/[0.08] hover:border-[#FF5E2B]/60 text-xs font-medium text-[#FAFAFA] flex items-center gap-1.5 flex-shrink-0 disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {isClearing ? 'Clearing…' : 'Clear cache'}
                </button>
              </div>
              {quota ? (
                <div className="space-y-1.5">
                  <div className="h-1.5 rounded-full bg-[var(--k-track)] overflow-hidden">
                    <div className="h-full rounded-full bg-[#FF5E2B]" style={{ width: `${Math.max(1, usagePct)}%` }} />
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">Browser quota: {formatBytes(quota)}</p>
                </div>
              ) : null}
            </Card>
            <ul className="mt-5 space-y-2 text-[13px] text-[#8E8E93] max-w-2xl leading-relaxed">
              <li>The next song in your queue is prepared in the background while the current one plays.</li>
              <li>Only the last 24 songs are kept; the oldest ones are removed automatically.</li>
            </ul>
          </section>
        );
      }

      case 'account':
        return (
          <section>
            <SectionHeader title="Account" description="Manage your Kasatune account and Spotify integration." />
            <div className="space-y-3 max-w-2xl">
              <Card className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full overflow-hidden bg-[#1D1D22] flex items-center justify-center flex-shrink-0">
                    {authUser.avatarUrl ? (
                      <img src={authUser.avatarUrl} alt="" width={44} height={44} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-semibold text-[#FAFAFA] uppercase">{authUser.name.slice(0, 2)}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#FAFAFA] truncate">{authUser.name}</p>
                    <p className="text-xs text-[#8E8E93] truncate">{authUser.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="k-press h-9 px-3.5 rounded-full border border-white/[0.08] hover:border-[#FF5E2B]/60 text-xs font-medium text-[#FAFAFA] flex items-center gap-1.5 flex-shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#FF5E2B]" aria-hidden="true" />
                  Log out
                </button>
              </Card>

              {isSpotifyConnected && (
                <Card className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#FAFAFA]">Spotify</p>
                    <p className="text-xs text-[#8E8E93]">Connected</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onDisconnectSpotify();
                      toast('Spotify disconnected', { tone: 'info' });
                    }}
                    className="k-press h-9 px-3.5 rounded-full border border-white/[0.08] text-xs text-[#8E8E93] hover:text-[#FAFAFA]"
                  >
                    Disconnect
                  </button>
                </Card>
              )}

              <Card className="p-4">
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSetSpotifyClientId(clientIdDraft.trim());
                    toast('Spotify Client ID saved');
                  }}
                >
                  <label htmlFor="spotify-cid" className="block text-sm font-medium text-[#FAFAFA]">
                    Spotify Client ID <span className="text-[#8E8E93] font-normal">(optional)</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="spotify-cid"
                      type="text"
                      value={clientIdDraft}
                      onChange={(e) => setClientIdDraft(e.target.value)}
                      placeholder="Paste the Client ID from your Spotify Dashboard"
                      className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-sm text-[#FAFAFA] placeholder-[#8E8E93] focus:outline-none focus:border-[#FF5E2B] transition-colors"
                    />
                    <button type="submit" className="k-press h-10 px-4 rounded-xl bg-[#FF5E2B] hover:bg-[#FF7A4F] text-[#050507] text-xs font-semibold flex-shrink-0">
                      Save
                    </button>
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">
                    Redirect URI: <code className="text-[#FF5E2B] select-all break-all">{window.location.origin + '/'}</code>
                  </p>
                </form>
              </Card>
            </div>
          </section>
        );
    }
  };

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden custom-scrollbar">
      <div className="k-page-in max-w-[1060px] mx-auto px-4 sm:px-8 pt-6 sm:pt-10 pb-36 md:pb-32">
        <div className="flex items-center gap-3 mb-8">
          <button
            type="button"
            onClick={onBack}
            className="k-press k-icon-btn w-9 h-9 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA]"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <h1 className="text-[28px] sm:text-[34px] font-bold text-[#FAFAFA] tracking-[-0.03em] leading-none">Settings</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[210px_1fr] gap-6 md:gap-12">
          <nav aria-label="Settings sections" className="flex md:flex-col gap-1 overflow-x-auto -mx-1 px-1 md:mx-0 md:px-0">
            {SECTIONS.map(({ id, label, icon: Icon }) => {
              const selected = active === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActive(id)}
                  aria-current={selected ? 'page' : undefined}
                  className={`k-press relative h-10 px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-medium whitespace-nowrap text-left ${
                    selected ? 'bg-white/[0.07] text-[#FAFAFA]' : 'text-[#8E8E93] hover:text-[#FAFAFA] hover:bg-white/[0.04]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`hidden md:block absolute left-0 top-2.5 bottom-2.5 w-[2px] rounded-full bg-[#FF5E2B] origin-center transition-transform duration-300 ${
                      selected ? 'scale-y-100' : 'scale-y-0'
                    }`}
                  />
                  <Icon className={`w-4 h-4 ${selected ? 'text-[#FF5E2B]' : ''}`} />
                  {label}
                </button>
              );
            })}
          </nav>

          <div key={active} className="k-page-in min-w-0">
            {renderSection()}
          </div>
        </div>
      </div>
      <ConfirmDialog request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </div>
  );
};
