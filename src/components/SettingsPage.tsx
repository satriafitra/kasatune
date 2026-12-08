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

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const SECTIONS: Array<{ id: SectionId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'recap', label: 'Rekap Musik', icon: BarChart3 },
  { id: 'appearance', label: 'Tampilan', icon: Palette },
  { id: 'playback', label: 'Pemutaran & Cache', icon: HardDrive },
  { id: 'account', label: 'Akun', icon: UserIcon },
];

function formatMinutes(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  if (safe < 60) return `${safe} dtk`;
  const mins = Math.floor(safe / 60);
  if (mins < 60) return `${mins} mnt`;
  const hours = Math.floor(mins / 60);
  return `${hours} j ${mins % 60} mnt`;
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
  const [clientIdSaved, setClientIdSaved] = useState(false);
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

  const now = new Date();
  const monthLabel = `${MONTHS_ID[now.getMonth()]} ${now.getFullYear()}`;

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
            <SectionHeader title="Rekap Musik" description={`Statistik dengarmu di ${monthLabel}. Dihitung hanya saat lagu benar-benar diputar.`} />
            <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-6">
              <Card className="p-3.5 sm:p-5">
                <p className="text-[11px] sm:text-xs text-[#8E8E93] leading-snug">Total didengar</p>
                <p className="text-[22px] sm:text-3xl font-bold text-[#FAFAFA] tracking-tight tabular-nums leading-tight mt-1">{formatMinutes(listenedSeconds)}</p>
              </Card>
              <Card className="p-3.5 sm:p-5">
                <p className="text-[11px] sm:text-xs text-[#8E8E93] leading-snug">Artis tersimpan</p>
                <p className="text-[22px] sm:text-3xl font-bold text-[#FAFAFA] tracking-tight tabular-nums leading-tight mt-1">{pinnedCount}</p>
              </Card>
              <Card className="p-3.5 sm:p-5">
                <p className="text-[11px] sm:text-xs text-[#8E8E93] leading-snug">Lagu favorit</p>
                <p className="text-[22px] sm:text-3xl font-bold text-[#FAFAFA] tracking-tight tabular-nums leading-tight mt-1">{likedCount}</p>
              </Card>
            </div>

            <h3 id="settings-recap" className="text-sm font-semibold text-[#FAFAFA] mb-3">Artis paling sering didengar</h3>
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
                          className="h-full rounded-full bg-[#FF6B35] transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                          style={{ width: `${Math.max(4, (a.seconds / maxArtistSec) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <Card className="p-5 text-[13px] text-[#8E8E93]">Belum ada data. Putar beberapa lagu dan rekapmu akan muncul di sini.</Card>
            )}
          </section>
        );

      case 'appearance':
        return (
          <section>
            <SectionHeader title="Tampilan" description="Pilih tema yang paling nyaman di matamu. Pilihan disimpan di perangkat ini." />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
              {([
                { id: 'dark', label: 'Gelap', icon: Moon, canvas: '#07070A', bar: 'bg-white/80', block: 'bg-white/15', border: 'border-white/10' },
                { id: 'light', label: 'Terang', icon: Sun, canvas: '#F6F4EF', bar: 'bg-[#151519]/80', block: 'bg-black/10', border: 'border-black/10' },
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
                      selected ? 'border-[#FF6B35] bg-[#FF6B35]/[0.06]' : 'border-white/[0.08] hover:border-white/[0.16]'
                    }`}
                  >
                    <div
                      className={`k-card-art kasatune-on-photo h-28 rounded-xl border ${opt.border} p-3 flex flex-col justify-between overflow-hidden`}
                      style={{ backgroundColor: opt.canvas }}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`w-14 h-1.5 rounded-full ${opt.bar}`} />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#FF6B35]" />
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
                          selected ? 'bg-[#FF6B35] text-[#050507] scale-100' : 'border border-white/[0.16] scale-90'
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
              title="Pemutaran & Cache"
              description="Lagu yang sudah diputar disimpan di perangkatmu, jadi memutar ulang atau pindah lagu tidak perlu mengunduh lagi."
            />
            <Card className="p-5 space-y-4 max-w-2xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[#FAFAFA]">Lagu tersimpan offline</p>
                  <p className="text-[13px] text-[#8E8E93] mt-0.5">
                    {cacheStats ? `${cacheStats.tracks} lagu · ${formatBytes(usage)} dipakai` : 'Menghitung…'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isClearing || !cacheStats || cacheStats.tracks === 0}
                  onClick={async () => {
                    setIsClearing(true);
                    try {
                      await clearAudioCache();
                      setCacheStats(await getAudioCacheStats());
                    } finally {
                      setIsClearing(false);
                    }
                  }}
                  className="k-press h-9 px-3.5 rounded-full border border-white/[0.08] hover:border-[#FF6B35]/60 text-xs font-medium text-[#FAFAFA] flex items-center gap-1.5 flex-shrink-0 disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {isClearing ? 'Menghapus…' : 'Hapus cache'}
                </button>
              </div>
              {quota ? (
                <div className="space-y-1.5">
                  <div className="h-1.5 rounded-full bg-[var(--k-track)] overflow-hidden">
                    <div className="h-full rounded-full bg-[#FF6B35]" style={{ width: `${Math.max(1, usagePct)}%` }} />
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">Kuota browser: {formatBytes(quota)}</p>
                </div>
              ) : null}
            </Card>
            <ul className="mt-5 space-y-2 text-[13px] text-[#8E8E93] max-w-2xl leading-relaxed">
              <li>Lagu berikutnya di antrian disiapkan otomatis di latar belakang saat lagu sekarang diputar.</li>
              <li>Hanya 24 lagu terakhir yang disimpan; yang paling lama otomatis terhapus.</li>
            </ul>
          </section>
        );
      }

      case 'account':
        return (
          <section>
            <SectionHeader title="Akun" description="Kelola akun Kasatune dan integrasi Spotify." />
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
                  className="k-press h-9 px-3.5 rounded-full border border-white/[0.08] hover:border-[#FF6B35]/60 text-xs font-medium text-[#FAFAFA] flex items-center gap-1.5 flex-shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#FF6B35]" aria-hidden="true" />
                  Keluar
                </button>
              </Card>

              {isSpotifyConnected && (
                <Card className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#FAFAFA]">Spotify</p>
                    <p className="text-xs text-[#8E8E93]">Terhubung</p>
                  </div>
                  <button
                    type="button"
                    onClick={onDisconnectSpotify}
                    className="k-press h-9 px-3.5 rounded-full border border-white/[0.08] text-xs text-[#8E8E93] hover:text-[#FAFAFA]"
                  >
                    Putuskan
                  </button>
                </Card>
              )}

              <Card className="p-4">
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSetSpotifyClientId(clientIdDraft.trim());
                    setClientIdSaved(true);
                    setTimeout(() => setClientIdSaved(false), 1800);
                  }}
                >
                  <label htmlFor="spotify-cid" className="block text-sm font-medium text-[#FAFAFA]">
                    Spotify Client ID <span className="text-[#8E8E93] font-normal">(opsional)</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="spotify-cid"
                      type="text"
                      value={clientIdDraft}
                      onChange={(e) => setClientIdDraft(e.target.value)}
                      placeholder="Tempel Client ID dari Spotify Dashboard"
                      className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-sm text-[#FAFAFA] placeholder-[#8E8E93] focus:outline-none focus:border-[#FF6B35] transition-colors"
                    />
                    <button type="submit" className="k-press h-10 px-4 rounded-xl bg-[#FF6B35] hover:bg-[#FF8352] text-[#050507] text-xs font-semibold flex-shrink-0">
                      {clientIdSaved ? 'Tersimpan' : 'Simpan'}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">
                    Redirect URI: <code className="text-[#FF6B35] select-all break-all">{window.location.origin + '/'}</code>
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
            aria-label="Kembali"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <h1 className="text-[28px] sm:text-[34px] font-bold text-[#FAFAFA] tracking-[-0.03em] leading-none">Pengaturan</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[210px_1fr] gap-6 md:gap-12">
          <nav aria-label="Bagian pengaturan" className="flex md:flex-col gap-1 overflow-x-auto -mx-1 px-1 md:mx-0 md:px-0">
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
                    className={`hidden md:block absolute left-0 top-2.5 bottom-2.5 w-[2px] rounded-full bg-[#FF6B35] origin-center transition-transform duration-300 ${
                      selected ? 'scale-y-100' : 'scale-y-0'
                    }`}
                  />
                  <Icon className={`w-4 h-4 ${selected ? 'text-[#FF6B35]' : ''}`} />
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
    </div>
  );
};
