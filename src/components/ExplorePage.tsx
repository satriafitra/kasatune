/**
 * Explore: search across songs, artists and albums, with genre filters.
 * Empty query shows "Browse all" genre tiles.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Play, Pause, Heart, Loader2 } from 'lucide-react';
import { TrackMenu } from './TrackMenu';
import type { BackendRadioheadTrack } from '../api/backend';
import {
  searchLiveMusic,
  searchLiveArtists,
  searchLiveAlbums,
  isSameTrack,
  type LiveAlbumItem,
} from '../api/liveSearch';
import { DEMO } from '../demo/demoMode';
import { DEMO_GENRES } from '../demo/demoData';

const GENRE_ART: Record<string, { color: string; image: string }> = {
  'Synth-pop': { color: '#C2410C', image: '1618005182384-a83a8bd57fbe' },
  'Indie Rock': { color: '#3F6212', image: '1506905925346-21bda4d32df4' },
  'Dream Pop': { color: '#7E22CE', image: '1579546929518-9e396f3cc809' },
  'R&B': { color: '#9F1239', image: '1550859492-d5da9d8e45f3' },
  Synthwave: { color: '#1D4ED8', image: '1614850523459-c2f4c699c52e' },
  'Lo-fi': { color: '#0F766E', image: '1470071459604-3b5ec3a7fe05' },
  'Alt Rock': { color: '#B45309', image: '1541701494587-cb58502866ab' },
  Acoustic: { color: '#A16207', image: '1500530855697-b586d89ba3ee' },
  Pop: { color: '#C2410C', image: '1514525253161-7a46d19cd819' },
  'Hip-Hop': { color: '#9F1239', image: '1493225457124-a3eb161ffa5f' },
  Rock: { color: '#B45309', image: '1501386761578-eac5c94b800a' },
  Electronic: { color: '#1D4ED8', image: '1470225620780-dba8ba36b745' },
  Jazz: { color: '#0F766E', image: '1511671782779-c97d3d27a1d4' },
  'K-Pop': { color: '#7E22CE', image: '1516280440614-37939bbacd81' },
};

const GENRES = DEMO ? DEMO_GENRES : ['Pop', 'Hip-Hop', 'Rock', 'Indie Rock', 'R&B', 'Electronic', 'Lo-fi', 'Acoustic'];

const art = (id: string) => `https://images.unsplash.com/photo-${id}?w=300&h=300&fit=crop&q=70&auto=format`;

function formatDuration(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

interface ExplorePageProps {
  query: string;
  genre: string;
  onQueryChange: (q: string) => void;
  onGenreChange: (g: string) => void;
  activeTrack: BackendRadioheadTrack | null;
  isPlaying: boolean;
  onSelectTrack: (track: BackendRadioheadTrack, list: BackendRadioheadTrack[]) => void;
  onTogglePlay: () => void;
  onOpenArtist: (item: LiveAlbumItem) => void;
  onOpenAlbum: (item: LiveAlbumItem) => void;
  isLikedTrack?: (id: string) => boolean;
  onToggleLikeTrack?: (track: BackendRadioheadTrack) => void;
}

export const ExplorePage: React.FC<ExplorePageProps> = ({
  query,
  genre,
  onQueryChange,
  onGenreChange,
  activeTrack,
  isPlaying,
  onSelectTrack,
  onTogglePlay,
  onOpenArtist,
  onOpenAlbum,
  isLikedTrack,
  onToggleLikeTrack,
}) => {
  const [songs, setSongs] = useState<BackendRadioheadTrack[]>([]);
  const [artists, setArtists] = useState<LiveAlbumItem[]>([]);
  const [albums, setAlbums] = useState<LiveAlbumItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const term = (query || genre).trim();

  useEffect(() => {
    if (!term) {
      setSongs([]);
      setArtists([]);
      setAlbums([]);
      return;
    }
    const controller = new AbortController();
    setIsLoading(true);
    const id = setTimeout(async () => {
      try {
        const [s, ar, al] = await Promise.all([
          searchLiveMusic(term, 12, controller.signal).catch(() => []),
          searchLiveArtists(term, controller.signal).catch(() => []),
          searchLiveAlbums(term, 12, controller.signal).catch(() => []),
        ]);
        if (controller.signal.aborted) return;
        // A genre chip narrows every list to that genre
        const g = genre.trim().toLowerCase();
        setSongs(g && DEMO ? s.filter((t) => t.mood.toLowerCase().includes(g)) : s);
        setArtists(g && DEMO ? ar.filter((a) => (a.genre || '').toLowerCase() === g) : ar);
        setAlbums(
          g && DEMO ? al.filter((a) => ar.some((x) => x.name === a.artist && (x.genre || '').toLowerCase() === g)) : al
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }, 220);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [term, genre]);

  const topArtist = artists[0];
  const hasResults = songs.length + artists.length + albums.length > 0;

  const chips = useMemo(() => ['All', ...GENRES], []);

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden custom-scrollbar">
    <div className="k-page-in w-full max-w-[1160px] mx-auto px-4 sm:px-8 pt-5 sm:pt-10 pb-[calc(150px+env(safe-area-inset-bottom))] md:pb-32 space-y-6 sm:space-y-8">
      <header className="space-y-4">
        <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-[var(--k-ink)]">Explore</h1>
        <label className="relative flex items-center h-12 rounded-2xl bg-[var(--k-surface)] border border-[var(--k-line)] focus-within:border-[var(--k-accent)] transition-colors">
          <Search className="absolute left-4 w-[18px] h-[18px] text-[var(--k-muted)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Artists, songs, albums or moods"
            aria-label="Search Kasatune"
            className="w-full h-full bg-transparent pl-11 pr-11 text-[15px] text-[var(--k-ink)] placeholder:text-[var(--k-muted)] outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                inputRef.current?.focus();
              }}
              className="k-press k-icon-btn absolute right-2 w-8 h-8 rounded-full flex items-center justify-center text-[var(--k-muted)] hover:text-[var(--k-ink)]"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </label>

        <div className="flex gap-2 overflow-x-auto k-shelf -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap" role="tablist" aria-label="Genres">
          {chips.map((c) => {
            const active = c === 'All' ? !genre : genre === c;
            return (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onGenreChange(c === 'All' ? '' : c)}
                className={`k-press h-9 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap border transition-colors ${
                  active
                    ? 'bg-[var(--k-ink)] text-[var(--k-canvas)] border-transparent'
                    : 'bg-transparent text-[var(--k-ink)] border-[var(--k-track)] hover:bg-[var(--k-hover)]'
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
      </header>

      {!term ? (
        <section className="space-y-3">
          <h2 className="text-[19px] sm:text-xl font-bold sm:font-semibold tracking-tight text-[var(--k-ink)]">Browse all</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {GENRES.map((g) => {
              const a = GENRE_ART[g] || GENRE_ART.Pop;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => onGenreChange(g)}
                  className="k-press kasatune-on-photo relative h-[104px] sm:h-[124px] rounded-2xl overflow-hidden text-left p-4 group"
                  style={{ backgroundColor: a.color }}
                >
                  <span className="relative z-10 text-[17px] sm:text-lg font-bold text-white tracking-tight">{g}</span>
                  <img
                    src={art(a.image)}
                    alt=""
                    loading="lazy"
                    className="absolute -right-3 -bottom-3 w-[84px] h-[84px] sm:w-[96px] sm:h-[96px] rounded-xl object-cover rotate-[22deg] shadow-[0_10px_24px_rgba(0,0,0,0.45)] transition-transform duration-300 group-hover:rotate-[16deg] group-hover:scale-105"
                  />
                </button>
              );
            })}
          </div>
        </section>
      ) : isLoading && !hasResults ? (
        <div className="flex items-center gap-2 text-sm text-[var(--k-muted)] py-10 justify-center">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Searching…
        </div>
      ) : !hasResults ? (
        <div className="py-14 text-center space-y-1">
          <p className="text-base font-semibold text-[var(--k-ink)]">No results for “{term}”</p>
          <p className="text-sm text-[var(--k-muted)]">Check the spelling or try another genre.</p>
        </div>
      ) : (
        <>
          <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 lg:gap-8">
            {topArtist && (
              <section className="space-y-3">
                <h2 className="text-[19px] sm:text-xl font-bold sm:font-semibold tracking-tight text-[var(--k-ink)]">Top result</h2>
                <button
                  type="button"
                  onClick={() => onOpenArtist(topArtist)}
                  className="k-card k-press w-full text-left rounded-2xl p-5 bg-[var(--k-surface)] border border-[var(--k-line)] hover:bg-[var(--k-hover)] transition-colors"
                >
                  <img
                    src={topArtist.imageUrl}
                    alt=""
                    className="w-[92px] h-[92px] rounded-full object-cover shadow-[0_12px_28px_rgba(0,0,0,0.4)]"
                  />
                  <p className="mt-5 text-[26px] font-bold tracking-tight text-[var(--k-ink)] truncate">{topArtist.name}</p>
                  <p className="mt-1 text-[13px] text-[var(--k-muted)]">
                    Artist{topArtist.genre ? ` · ${topArtist.genre}` : ''}
                  </p>
                </button>
              </section>
            )}

            {songs.length > 0 && (
              <section className="space-y-2 sm:space-y-3 min-w-0">
                <h2 className="text-[19px] sm:text-xl font-bold sm:font-semibold tracking-tight text-[var(--k-ink)]">Songs</h2>
                <ol className="space-y-0.5 -mx-2 sm:mx-0">
                  {songs.slice(0, 6).map((t) => {
                    const isActive = isSameTrack(t, activeTrack);
                    const liked = isLikedTrack?.(t.id) || false;
                    const play = () => (isActive ? onTogglePlay() : onSelectTrack(t, songs));
                    return (
                      <li
                        key={t.id}
                        className={`k-row group flex items-center gap-3 pl-2 pr-0.5 py-1.5 rounded-xl ${isActive ? 'bg-[var(--k-hover)]' : ''}`}
                        onDoubleClick={play}
                      >
                        <button
                          type="button"
                          onClick={play}
                          className="relative w-11 h-11 rounded-lg overflow-hidden flex-shrink-0 bg-[var(--k-surface)]"
                          aria-label={`${isActive && isPlaying ? 'Pause' : 'Play'} ${t.title}`}
                        >
                          <img src={t.coverUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                          <span
                            className={`absolute inset-0 flex items-center justify-center bg-black/45 text-white transition-opacity ${
                              isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            {isActive && isPlaying ? (
                              <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                            ) : (
                              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                            )}
                          </span>
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className={`text-[15px] sm:text-sm font-medium truncate ${isActive ? 'text-[var(--k-accent)]' : 'text-[var(--k-ink)]'}`}>
                            {t.title}
                          </p>
                          <p className="text-[13px] sm:text-xs text-[var(--k-muted)] truncate mt-0.5">
                            {t.artist} · {t.album}
                          </p>
                        </div>
                        <div className="k-row-actions flex items-center gap-0.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleLikeTrack?.(t)}
                            className={`k-press k-icon-btn w-9 h-9 rounded-full items-center justify-center ${
                              liked ? 'flex text-[var(--k-accent)]' : 'hidden sm:flex k-reveal text-[var(--k-muted)] hover:text-[var(--k-ink)]'
                            }`}
                            aria-label={liked ? `Remove ${t.title} from Liked Songs` : `Save ${t.title} to Liked Songs`}
                            aria-pressed={liked}
                          >
                            <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} aria-hidden="true" />
                          </button>
                          <span className="hidden sm:inline text-xs tabular-nums text-[var(--k-muted)] min-w-[40px] text-right pr-1">
                            {formatDuration(t.durationMs)}
                          </span>
                          <TrackMenu track={t} />
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}
          </div>

          {artists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[19px] sm:text-xl font-bold sm:font-semibold tracking-tight text-[var(--k-ink)]">Artists</h2>
              <div className="flex gap-3 sm:gap-4 overflow-x-auto k-shelf -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-4 lg:grid-cols-6">
                {artists.slice(0, 6).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onOpenArtist(a)}
                    className="k-card k-press flex-shrink-0 w-[128px] sm:w-auto text-left rounded-2xl p-2.5 sm:p-3 hover:bg-[var(--k-hover)] transition-colors"
                  >
                    <span className="block aspect-square rounded-full overflow-hidden bg-[var(--k-surface)]">
                      <img src={a.imageUrl} alt="" loading="lazy" className="k-card-art w-full h-full object-cover" />
                    </span>
                    <span className="block mt-3 text-sm font-semibold text-[var(--k-ink)] truncate">{a.name}</span>
                    <span className="block text-xs text-[var(--k-muted)] mt-0.5">Artist</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {albums.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[19px] sm:text-xl font-bold sm:font-semibold tracking-tight text-[var(--k-ink)]">Albums</h2>
              <div className="flex gap-3 sm:gap-4 overflow-x-auto k-shelf -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-4 lg:grid-cols-6">
                {albums.slice(0, 6).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onOpenAlbum(a)}
                    className="k-card k-press flex-shrink-0 w-[140px] sm:w-auto text-left rounded-2xl p-2.5 sm:p-3 hover:bg-[var(--k-hover)] transition-colors"
                  >
                    <span className="block aspect-square rounded-xl overflow-hidden bg-[var(--k-surface)]">
                      <img src={a.imageUrl} alt="" loading="lazy" className="k-card-art w-full h-full object-cover" />
                    </span>
                    <span className="block mt-3 text-sm font-semibold text-[var(--k-ink)] truncate">{a.name}</span>
                    <span className="block text-xs text-[var(--k-muted)] mt-0.5 truncate">
                      {a.year ? `${a.year} · ` : ''}
                      {a.artist}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
    </div>
  );
};
