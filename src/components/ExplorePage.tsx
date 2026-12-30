/**
 * Explore: the search line is the headline. Empty, it lists every genre as words;
 * a genre shows its chart; typing searches songs, artists and albums.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { GenreIndex } from './HomeFeed';
import { TrackRow, TrackRowSkeleton } from './TrackRow';
import { StateMessage } from './Feedback';
import { ArtistDisc } from './ui/Art';
import { Page, Section, SleeveItem, Tabs } from './ui/Layout';
import { SlideSection } from './ui/SlideSection';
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
    return rankSongs(q, [{ songs: own, bonus: 0.35 }, { songs }], 20);
  }, [isGenreView, songs, ownTracks, q]);

  const hasResults = visibleSongs.length + artists.length + albums.length > 0;

  const songRows = visibleSongs.map((t, i) => {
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
  });

  return (
    <Page label="Explore">
      <header className="space-y-4">
        <h1 className="sr-only">Explore</h1>
        <div className="search-line" role="search">
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            placeholder="Song, artist or album"
            aria-label="Search songs, artists and albums"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                inputRef.current?.focus();
              }}
              className="icon-btn k-press"
              aria-label="Clear search"
            >
              <X className="w-6 h-6" aria-hidden="true" />
            </button>
          )}
        </div>
        {isGenreView && genres.length > 0 && (
          <Tabs
            label="Genres"
            items={[{ id: '', label: 'All genres' }, ...genres.map((g) => ({ id: g.name, label: g.name }))]}
            value={genres.find((g) => g.id === genreId)?.name ?? null}
            onChange={onGenreChange}
          />
        )}
      </header>

      {!term ? (
        <section aria-labelledby="genres-title" className="enter">
          <h2 id="genres-title" className="t-title mb-4">Browse by genre</h2>
          {genres.length > 0 ? (
            <GenreIndex genres={genres} onOpen={onGenreChange} />
          ) : hasGenreError ? (
            <StateMessage error title="Couldn’t load the genres" message="Search still works. Check your connection, then try again." action={{ label: 'Try again', onClick: onRetryGenres }} />
          ) : (
            <div className="genre-index" role="status" aria-label="Loading genres">
              {[9, 12, 7, 10, 13, 8, 12, 10, 9].map((w, i) => (
                <span key={i} className="genre-line">
                  <span className="genre-pic skeleton" />
                  <span className="h-4 rounded-full skeleton max-w-[60%]" style={{ width: `${w}rem` }} />
                </span>
              ))}
            </div>
          )}
        </section>
      ) : isLoading && !hasResults ? (
        <ol role="status" aria-label={isGenreView ? 'Loading songs' : 'Searching'}>
          <TrackRowSkeleton count={8} />
        </ol>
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
          {isGenreView ? (
            <Section title={`Top ${genre} songs`}>
              <ol className="rows-2" style={{ '--rows': Math.ceil(songRows.length / 2) } as React.CSSProperties}>
                {songRows}
              </ol>
            </Section>
          ) : (
            <div className={topArtist && songRows.length > 0 ? 'split' : ''}>
              {topArtist && (
                <div className="top-artist">
                  <ArtistDisc imageUrl={topArtist.imageUrl} name={topArtist.name} note={`Artist${topArtist.genre ? `, ${topArtist.genre}` : ''}`} onClick={() => onOpenArtist(topArtist)} />
                </div>
              )}
              {songRows.length > 0 && (
                <section aria-label="Songs" className="min-w-0">
                  <h2 className="t-title mb-2">Songs</h2>
                  <ol>{songRows}</ol>
                </section>
              )}
            </div>
          )}

          {artists.length > (topArtist ? 1 : 0) && (
            <SlideSection kind="artists" title={topArtist ? 'More artists' : 'Artists'}>
              {artists.slice(topArtist ? 1 : 0, 12).map((a) => (
                <ArtistDisc key={a.id} imageUrl={a.imageUrl} name={a.name} onClick={() => onOpenArtist(a)} />
              ))}
            </SlideSection>
          )}

          {albums.length > 0 && (
            <SlideSection title="Albums">
              {albums.map((a) => (
                <SleeveItem key={a.id} title={a.name} note={[a.year, a.artist].filter(Boolean).join(', ')} image={a.imageUrl} onClick={() => onOpenAlbum(a)} />
              ))}
            </SlideSection>
          )}
        </>
      )}
    </Page>
  );
};
