/**
 * Explore: search across songs, artists and albums, with genre filters.
 * Empty query shows "Browse all" genre tiles.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { GenreTile } from './HomeFeed';
import { hideBrokenImage, TrackRow } from './TrackRow';
import { StateMessage } from './Feedback';
import { sizedImage } from '../utils/format';
import { matchLevel, rankSongs } from '../utils/searchRank';
import type { BackendRadioheadTrack } from '../api/backend';
import {
  searchLiveMusic,
  searchLiveArtists,
  searchLiveAlbums,
  fetchGenreChart,
  isSameTrack,
  type GenreItem,
  type LiveAlbumItem,
} from '../api/liveSearch';

interface ExplorePageProps {
  /** Songs the listener saved or played. */
  ownTracks: BackendRadioheadTrack[];
  /** Genres of the music service (empty while Home data is loading). */
  genres: GenreItem[];
  hasGenreError: boolean;
  onRetryGenres: () => void;
  query: string;
  genre: string;
  onQueryChange: (q: string) => void;
  onGenreChange: (g: string) => void;
  activeTrack: BackendRadioheadTrack | null;
  isPlaying: boolean;
  onSelectTrack: (track: BackendRadioheadTrack) => void;
  onTogglePlay: () => void;
  onOpenArtist: (item: LiveAlbumItem) => void;
  onOpenAlbum: (item: LiveAlbumItem) => void;
  isLikedTrack?: (id: string) => boolean;
  onToggleLikeTrack?: (track: BackendRadioheadTrack) => void;
}

export const ExplorePage: React.FC<ExplorePageProps> = ({
  genres,
  hasGenreError,
  onRetryGenres,
  query,
  genre,
  ownTracks,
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
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Typing searches everything; without a query the chosen genre shows its chart
  const q = query.trim();
  const genreId = genres.find((g) => g.name.toLowerCase() === genre.trim().toLowerCase())?.id;
  const term = q || genre.trim();
  const isGenreView = !q && Boolean(genre);

  useEffect(() => {
    setHasError(false);
    if (!term || (isGenreView && genreId === undefined)) {
      setSongs([]);
      setArtists([]);
      setAlbums([]);
      setIsLoading(false);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setIsLoading(true);
    const id = setTimeout(
      async () => {
        if (isGenreView) {
          const chart = await fetchGenreChart(genreId!, signal).catch(() => null);
          if (signal.aborted) return;
          setSongs(chart?.tracks || []);
          setArtists(chart?.artists || []);
          setAlbums([]);
          setHasError(!chart);
        } else {
          const [s, ar, al] = await Promise.allSettled([searchLiveMusic(q, 50, signal), searchLiveArtists(q, signal), searchLiveAlbums(q, 12, signal)]);
          if (signal.aborted) return;
          setSongs(s.status === 'fulfilled' ? s.value : []);
          setArtists(ar.status === 'fulfilled' ? ar.value : []);
          setAlbums(al.status === 'fulfilled' ? al.value : []);
          setHasError([s, ar, al].some((r) => r.status === 'rejected'));
        }
        setIsLoading(false);
      },
      isGenreView ? 0 : 280
    );
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [term, q, isGenreView, genreId, attempt]);

  const topArtist = isGenreView ? undefined : artists[0];
  const visibleSongs = useMemo(() => {
    if (isGenreView) return songs;
    const own = ownTracks.filter((t) => matchLevel(q, t) >= 2);
    return rankSongs(q, [{ songs: own, bonus: 1 }, { songs }], 20);
  }, [isGenreView, songs, ownTracks, q]);

  const hasResults = visibleSongs.length + artists.length + albums.length > 0;

  const chips = useMemo(() => ['All', ...genres.map((g) => g.name)], [genres]);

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
            placeholder="Artists, songs or albums"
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

        {genres.length > 0 && !q && (
        <div className="flex gap-2 overflow-x-auto k-shelf custom-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Genres">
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
        )}
      </header>

      {!term ? (
        <section className="space-y-3">
          <h2 className="text-[19px] sm:text-xl font-bold sm:font-semibold tracking-tight text-[var(--k-ink)]">Browse all</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {genres.map((g) => (
              <GenreTile key={g.id} genre={g} onClick={() => onGenreChange(g.name)} />
            ))}
            {genres.length === 0 && !hasGenreError && Array.from({ length: 8 }, (_, i) => <div key={i} className="h-[92px] sm:h-[112px] rounded-2xl k-skeleton" />)}
          </div>
          {genres.length === 0 && hasGenreError && (
            <StateMessage error title="Couldn’t load the genres" message="Search still works. Check your connection, then try again." action={{ label: 'Try again', onClick: onRetryGenres }} />
          )}
        </section>
      ) : isLoading && !hasResults ? (
        <div className="flex items-center gap-2 text-sm text-[var(--k-muted)] py-10 justify-center">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> {isGenreView ? 'Loading songs…' : 'Searching…'}
        </div>
      ) : !hasResults && hasError ? (
        <StateMessage
          error
          title={isGenreView ? `Couldn’t load ${genre}` : 'Couldn’t search right now'}
          message="Check your connection, then try again."
          action={{ label: 'Try again', onClick: () => setAttempt((n) => n + 1) }}
        />
      ) : !hasResults ? (
        <StateMessage title={`No results for “${term}”`} message={isGenreView ? 'Pick another genre.' : 'Check the spelling or try different keywords.'} />
      ) : (
        <>
          <div className={topArtist ? 'grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 lg:gap-8' : ''}>
            {topArtist && (
              <section className="space-y-3">
                <h2 className="text-[19px] sm:text-xl font-bold sm:font-semibold tracking-tight text-[var(--k-ink)]">Top result</h2>
                <button
                  type="button"
                  onClick={() => onOpenArtist(topArtist)}
                  className="k-card k-press w-full text-left rounded-2xl p-5 bg-[var(--k-surface)] border border-[var(--k-line)] hover:bg-[var(--k-hover)] transition-colors"
                >
                  <img
                    src={sizedImage(topArtist.imageUrl, 160)}
                    alt=""
                    onError={hideBrokenImage}
                    className="w-[92px] h-[92px] rounded-full object-cover shadow-[0_12px_28px_rgba(0,0,0,0.4)]"
                  />
                  <p className="mt-5 text-[26px] font-bold tracking-tight text-[var(--k-ink)] truncate">{topArtist.name}</p>
                  <p className="mt-1 text-[13px] text-[var(--k-muted)]">
                    Artist{topArtist.genre ? ` · ${topArtist.genre}` : ''}
                  </p>
                </button>
              </section>
            )}

            {visibleSongs.length > 0 && (
              <section className="space-y-2 sm:space-y-3 min-w-0">
                <h2 className="text-[19px] sm:text-xl font-bold sm:font-semibold tracking-tight text-[var(--k-ink)]">
                  {isGenreView ? `Top ${genre} songs` : 'Songs'}
                </h2>
                <ol className={`-mx-2 sm:mx-0 grid gap-y-0.5 ${isGenreView ? 'lg:grid-cols-2 lg:gap-x-8' : ''}`}>
                  {visibleSongs.map((t, i) => {
                    const isActive = isSameTrack(t, activeTrack);
                    return (
                      <TrackRow
                        key={t.id}
                        track={t}
                        index={i}
                        isActive={isActive}
                        isPlaying={isPlaying}
                        isLiked={isLikedTrack?.(t.id) || false}
                        onPlay={() => (isActive ? onTogglePlay() : onSelectTrack(t))}
                        onToggleLike={onToggleLikeTrack && (() => onToggleLikeTrack(t))}
                      />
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
                      <img src={sizedImage(a.imageUrl, 260)} alt="" loading="lazy" className="k-card-art w-full h-full object-cover" onError={hideBrokenImage} />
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
                      <img src={sizedImage(a.imageUrl, 260)} alt="" loading="lazy" className="k-card-art w-full h-full object-cover" onError={hideBrokenImage} />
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
