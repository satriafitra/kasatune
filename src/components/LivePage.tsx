/**
 * Live Sync: pick a friend and hear what they play on Spotify, at the same
 * moment (Discord Rich Presence through Lanyard). A friend who is listening turns.
 */
import React, { useState } from 'react';
import { ExternalLink, Plus, RefreshCw } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import { isSameTrack } from '../api/liveSearch';
import type { FriendLiveInfo, FriendPlaybackState } from '../hooks/useFriendSpotify';
import { KNOWN_FRIENDS } from '../hooks/useFriendSpotify';
import { friendClock, useClock } from '../utils/clock';
import { formatDuration } from '../utils/format';
import { formatTime } from '../utils/lrcParser';
import { Button, StateMessage } from './Feedback';
import { TrackRow } from './TrackRow';
import { Art, Vinyl } from './ui/Art';
import { Display, Page } from './ui/Layout';

/** Position of the friend's song (re-renders once a second, not the whole page). */
const FriendProgress: React.FC<{ durationMs: number }> = ({ durationMs }) => {
  const sec = useClock(friendClock, (ms) => Math.floor(ms / 1000));
  return (
    <div className="flex items-center gap-3 text-xs tabular-nums text-muted">
      <span>{formatTime(sec * 1000)}</span>
      <span className="flex-1 h-[3px] rounded-full bg-[var(--k-track)] overflow-hidden">
        <span className="block h-full bg-ink" style={{ width: `${durationMs > 0 ? Math.min(100, (sec * 100000) / durationMs) : 0}%` }} />
      </span>
      <span>{formatDuration(durationMs)}</span>
    </div>
  );
};

interface LivePageProps {
  playbackState: FriendPlaybackState | null;
  isLoading: boolean;
  isConnecting: boolean;
  isConnected: boolean;
  discordUserId?: string;
  friendsLiveMap: Record<string, FriendLiveInfo>;
  onSetDiscordUserId: (id: string) => void;
  onRefresh: () => void;
  onToggleConnect: () => void;
  onPlayOwnMusic: () => void;
  tracks: BackendRadioheadTrack[];
  track: BackendRadioheadTrack;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSelectTrack: (track: BackendRadioheadTrack) => void;
  isLikedTrack: (trackId: string) => boolean;
  onToggleLikeTrack: (track: BackendRadioheadTrack) => void;
}

export const LivePage: React.FC<LivePageProps> = ({
  playbackState,
  isLoading,
  isConnecting,
  isConnected,
  discordUserId = '',
  friendsLiveMap,
  onSetDiscordUserId,
  onRefresh,
  onToggleConnect,
  onPlayOwnMusic,
  tracks,
  track: activeTrack,
  isPlaying,
  onTogglePlay,
  onSelectTrack,
  isLikedTrack,
  onToggleLikeTrack,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const song = playbackState?.track;
  const isListening = Boolean(playbackState?.isPlaying && song);
  const preset = KNOWN_FRIENDS.find((f) => f.id === discordUserId);
  const name = playbackState?.friendName || preset?.name || 'Your friend';

  const friends = [
    ...KNOWN_FRIENDS.map((f) => ({ id: f.id, name: f.name, note: `@${f.username}`, avatarUrl: f.avatarUrl, isListening: Boolean(friendsLiveMap[f.id]?.isListening) })),
    // A friend added by id
    ...(discordUserId && !preset ? [{ id: discordUserId, name, note: 'Added by you', avatarUrl: playbackState?.avatarUrl || '', isListening }] : []),
  ];

  return (
    <Page label="Live Sync">
      <header className="space-y-4">
        <Display>Live Sync</Display>
        <p className="text-lg leading-snug max-w-[44ch] text-muted">Pick a friend and hear what they play on Spotify, at the same moment.</p>
      </header>

      <section aria-label="Friends" className="-mt-4">
        <div className="disc-row !pt-2">
          {friends.map((f) => (
            <button key={f.id} type="button" onClick={() => onSetDiscordUserId(f.id)} aria-pressed={isConnected && discordUserId === f.id} className="artist-btn artist-disc k-press">
              <Vinyl label={f.avatarUrl || undefined} className={f.isListening ? 'is-turning' : ''}>
                <span className="vinyl-label">{f.name.slice(0, 2)}</span>
              </Vinyl>
              <span className="disc-name">{f.name}</span>
              <span className="block text-center text-xs text-muted mt-0.5">{f.isListening ? 'Listening now' : f.note}</span>
            </button>
          ))}
          <button type="button" onClick={() => setIsAdding((v) => !v)} aria-expanded={isAdding} className="artist-btn k-press">
            <span className="flex items-center justify-center aspect-square rounded-full bg-hover text-muted">
              <Plus className="w-7 h-7" aria-hidden="true" />
            </span>
            <span className="disc-name">Add a friend</span>
          </button>
        </div>

        {isAdding && (
          <form
            className="mt-6 max-w-[460px] space-y-2 enter"
            onSubmit={(e) => {
              e.preventDefault();
              const id = draft.trim();
              if (!id) return;
              onSetDiscordUserId(id);
              setIsAdding(false);
              setDraft('');
            }}
          >
            <label htmlFor="discord-id" className="block text-[13px] font-semibold">
              Your friend’s Discord user ID
            </label>
            <div className="flex gap-2">
              <input id="discord-id" type="text" inputMode="numeric" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="519781597155950602" className="field" />
              <Button type="submit" tone="primary" disabled={!draft.trim()}>
                Add
              </Button>
            </div>
            <p className="t-note">They need to join discord.gg/lanyard once.</p>
          </form>
        )}
      </section>

      <section aria-label="Status" className="live-status" aria-live="polite">
        {!isConnected ? (
          <>
            <div className="min-w-0">
              <h2 className="t-title">Live Sync is off</h2>
              <p className="t-note mt-2">You’re playing your own music.</p>
            </div>
            <Button tone="primary" onClick={onToggleConnect}>
              Turn on
            </Button>
          </>
        ) : isListening && song ? (
          <>
            <div className="flex items-center gap-4 min-w-0 flex-1 basis-[300px]">
              <Art src={song.coverUrl} size={96} active playing className="w-24 h-24" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex items-center gap-2 text-[13px] text-muted">
                  <span className="k-live-dot" aria-hidden="true" />
                  {name} is playing
                </p>
                <p className="t-title break-words line-clamp-2">{song.title}</p>
                <p className="t-note truncate">{song.artist}</p>
                <FriendProgress durationMs={song.durationMs || 0} />
              </div>
            </div>
            <div className="flex items-center gap-1">
              {song.spotifyUrl && (
                <a href={song.spotifyUrl} target="_blank" rel="noreferrer" className="icon-btn k-press" aria-label="Open on Spotify" title="Open on Spotify">
                  <ExternalLink className="w-[18px] h-[18px]" aria-hidden="true" />
                </a>
              )}
              <Button onClick={onToggleConnect}>Turn off</Button>
            </div>
          </>
        ) : (
          <>
            <div className="min-w-0">
              <h2 className="t-title">{isConnecting ? `Looking for ${name}…` : `${name} isn’t playing anything right now`}</h2>
              <p className="t-note mt-2">Kasatune joins in as soon as a song starts.</p>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={onRefresh} className="icon-btn k-press" aria-label="Check again" title="Check again">
                <RefreshCw className={`w-[18px] h-[18px] ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              </button>
              <Button onClick={onPlayOwnMusic}>Play my own music</Button>
            </div>
          </>
        )}
      </section>

      <section aria-label="Songs">
        <h2 className="t-title">More to play</h2>
        <p className="t-note mt-1 mb-3">Playing one of these turns Live Sync off.</p>
        {tracks.length > 0 ? (
          <ol>
            {tracks.map((t, i) => (
              <TrackRow
                key={t.id}
                track={t}
                index={i}
                isActive={isSameTrack(t, activeTrack)}
                isPlaying={isPlaying}
                isLiked={isLikedTrack(t.id)}
                onPlay={() => (isSameTrack(t, activeTrack) ? onTogglePlay() : onSelectTrack(t))}
                onToggleLike={() => onToggleLikeTrack(t)}
                showAlbum
              />
            ))}
          </ol>
        ) : (
          <StateMessage title="No songs yet" message="Your friend’s song shows up here once they start listening." />
        )}
      </section>
    </Page>
  );
};
