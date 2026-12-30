/**
 * SettingsPage at /settings: recap, appearance, playback and account.
 * The recap is a poster: the more you listened to an artist, the wider the name.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { AuthUser } from '../utils/authStore';
import { clearAudioCache, getAudioCacheStats, subscribeMediaCache } from '../utils/mediaCache';
import { clearMusicApiCache } from '../api/musicApi';
import { Button, ConfirmDialog, StateMessage, toast, type ConfirmRequest } from './Feedback';
import { Avatar } from './TopBar';
import { Display, Page, Tabs } from './ui/Layout';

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

const SECTIONS: Array<{ id: SectionId; label: string }> = [
  { id: 'recap', label: 'Recap' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'playback', label: 'Playback' },
  { id: 'account', label: 'Account' },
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

/** One setting: what it is on the left, what you can do on the right. */
const Setting: React.FC<{ title: React.ReactNode; note?: React.ReactNode; children?: React.ReactNode }> = ({ title, note, children }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5 border-b border-line">
    <div className="min-w-0 flex-1 basis-[220px]">
      <p className="font-semibold">{title}</p>
      {note && <p className="t-note mt-0.5">{note}</p>}
    </div>
    {children}
  </div>
);

/** A small picture of the app in that theme: the deck with its record, and the page beside it. */
const THEMES = [
  { id: 'dark', label: 'Dark', canvas: '#000000', ink: '#ffffff' },
  { id: 'light', label: 'Light', canvas: '#ece3e8', ink: '#2b1018' },
] as const;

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
      toast('Saved songs cleared');
    } catch {
      toast('Couldn’t clear the saved songs', { tone: 'error', action: { label: 'Try again', onClick: () => void clearCache() } });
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

  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

  const renderSection = () => {
    switch (active) {
      case 'recap':
        return (
          <section aria-label="Recap" className="space-y-12">
            <div className="space-y-3">
              <p className="text-lg text-muted">You’ve listened for</p>
              <Display as="h2">{formatMinutes(listenedSeconds)}</Display>
              <p className="text-lg text-muted">
                with <strong className="text-ink">{count(pinnedCount, 'saved artist')}</strong> and <strong className="text-ink">{count(likedCount, 'liked song')}</strong> on this device.
              </p>
            </div>

            {topArtists.length > 0 ? (
              <div>
                <h3 className="t-title mb-4">Top artists</h3>
                <ol>
                  {topArtists.map((a) => {
                    const share = a.seconds / maxArtistSec;
                    return (
                      <li key={a.name} className="listen-row">
                        <span style={{ fontStretch: `${Math.round(62 + share * 63)}%`, fontSize: `clamp(1.375rem, ${(2.6 + share * 4.2).toFixed(2)}cqw, ${(1.6 + share * 2.6).toFixed(2)}rem)` }}>{a.name}</span>
                        <span className="t-note tabular-nums whitespace-nowrap">{formatMinutes(a.seconds)}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : (
              <StateMessage className="" title="No artists yet" message="Play a few songs and your top artists show up here." />
            )}
          </section>
        );

      case 'appearance':
        return (
          <section aria-label="Appearance">
            <p className="t-note mb-5">Your choice is saved on this device.</p>
            <div className="grid grid-cols-2 gap-4 sm:gap-6 max-w-[620px]" role="radiogroup" aria-label="Theme">
              {THEMES.map((t) => {
                const selected = theme === t.id;
                return (
                  <button key={t.id} type="button" role="radio" aria-checked={selected} onClick={() => onChangeTheme(t.id)} className="theme-card k-press text-left">
                    <span className="theme-shot" style={{ background: t.canvas, color: t.ink }} aria-hidden="true">
                      <span className="theme-deck">
                        <span />
                      </span>
                      <span className="theme-page">
                        <span className="w-4/5 !h-[14%]" />
                        <span className="w-1/2" />
                        <span className="w-2/3" />
                        <span className="w-3/5" />
                      </span>
                    </span>
                    <span className="flex items-center gap-2 mt-3 font-semibold">
                      {t.label}
                      {selected && <span className="w-2 h-2 rounded-full bg-accent" aria-hidden="true" />}
                    </span>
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
          <section aria-label="Playback" className="max-w-[680px]">
            <Setting
              title="Songs saved on this device"
              note={
                cacheStats
                  ? `${count(cacheStats.tracks, 'song')}, ${formatBytes(usage)}${quota ? ` of the ${formatBytes(quota)} this browser allows` : ''}`
                  : 'Calculating…'
              }
            >
              <Button
                disabled={isClearing || !cacheStats || cacheStats.tracks === 0}
                onClick={() =>
                  setConfirmRequest({
                    title: 'Clear saved songs?',
                    message: 'Songs and charts saved on this device are removed and download again when you need them. Your playlists, liked songs and stats stay.',
                    confirmLabel: 'Clear',
                    danger: true,
                    onConfirm: () => void clearCache(),
                  })
                }
              >
                {isClearing ? 'Clearing…' : 'Clear'}
              </Button>
              {quota ? (
                <span className="block w-full h-1.5 rounded-full bg-hover overflow-hidden" aria-hidden="true">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(1, usagePct)}%` }} />
                </span>
              ) : null}
            </Setting>
            <p className="t-note mt-5 max-w-[60ch]">
              Songs you’ve played don’t have to download again. The last 24 are kept, and the next song in your queue is prepared while the current one plays.
            </p>
          </section>
        );
      }

      case 'account':
        return (
          <section aria-label="Account" className="max-w-[680px]">
            <div className="flex items-center gap-4 pb-5 border-b border-line">
              <Avatar user={authUser} className="!w-16 !h-16 !text-lg" />
              <div className="min-w-0 flex-1">
                <p className="t-title break-words">{authUser.name}</p>
                <p className="t-note truncate mt-1">{authUser.email}</p>
              </div>
              <Button onClick={onLogout}>Log out</Button>
            </div>

            {isSpotifyConnected && (
              <Setting title="Spotify" note="Connected">
                <Button
                  onClick={() => {
                    onDisconnectSpotify();
                    toast('Spotify disconnected', { tone: 'info' });
                  }}
                >
                  Disconnect
                </Button>
              </Setting>
            )}

            <form
              className="py-5 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                onSetSpotifyClientId(clientIdDraft.trim());
                toast('Spotify Client ID saved');
              }}
            >
              <label htmlFor="spotify-cid" className="block font-semibold">
                Spotify Client ID <span className="text-muted font-normal">(optional)</span>
              </label>
              <div className="flex gap-2">
                <input id="spotify-cid" type="text" value={clientIdDraft} onChange={(e) => setClientIdDraft(e.target.value)} placeholder="From your Spotify Dashboard" className="field" />
                <Button type="submit" tone="primary">
                  Save
                </Button>
              </div>
              <p className="t-note">
                Redirect URI: <code className="select-all break-all text-ink">{window.location.origin + '/'}</code>
              </p>
            </form>
          </section>
        );
    }
  };

  return (
    <Page label="Settings">
      <header className="space-y-5">
        <div className="flex items-center gap-2 -ml-2.5">
          <button type="button" onClick={onBack} className="icon-btn k-press" aria-label="Back">
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <h1 className="t-title">Settings</h1>
        </div>
        <Tabs label="Settings" items={SECTIONS} value={active} onChange={setActive} />
      </header>
      <div key={active} className="enter -mt-4">
        {renderSection()}
      </div>
      <ConfirmDialog request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </Page>
  );
};
