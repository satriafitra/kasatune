/**
 * Home. Everything on it is real data:
 *   charts, new albums, chart artists and genres   /api/music (Apple Music, Deezer)
 *   collections and mixes                          the Kasatune catalogue
 *   jump back in, playlists, saved artists         this account
 * It opens with a crate to flip through: the two No. 1 songs, then the new albums.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Pause, Play, Plus, RotateCw } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import type { UserPlaylist } from '../hooks/usePlaylists';
import { fetchGenreChart, isSameTrack, type GenreItem, type LiveAlbumItem, type LiveHomeDiscovery } from '../api/liveSearch';
import { sizedImage } from '../utils/format';
import { CATALOG_ALBUMS, type PinnedServerItem } from './AddAlbumModal';
import { songCount } from './Collection';
import { FavoritesCover, PlaylistCover } from './Covers';
import { Button, StateMessage } from './Feedback';
import { TrackMenu } from './TrackMenu';
import { TrackRow, TrackRowSkeleton } from './TrackRow';
import { ArtistDisc, Fan, hideBrokenImage } from './ui/Art';
import { Crate, type CrateEntry } from './ui/Crate';
import { Display, EmptySleeve, Page, Section, SleeveItem, Tabs } from './ui/Layout';
import { SlideSection } from './ui/SlideSection';

type Track = BackendRadioheadTrack;

interface HomeFeedProps {
  data: LiveHomeDiscovery | null;
  isLoading: boolean;
  hasError: boolean;
  onRefresh: () => void;
  /** The bundled catalogue. */
  tracks: Track[];
  recentTracks: Track[];
  likedTracks: Track[];
  artistListeningSec: Record<string, number>;
  pinnedServers: PinnedServerItem[];
  playlists: UserPlaylist[];
  favoritesName: string;
  favoritesCoverUrl?: string;
  activeTrack: Track | null;
  isPlaying: boolean;
  /** With a list, its songs play in order; without one, similar songs follow. */
  onSelectTrack: (track: Track, list?: Track[]) => void;
  onTogglePlay: () => void;
  isLikedTrack: (trackId: string) => boolean;
  onToggleLikeTrack: (track: Track) => void;
  onOpenSavedArtist: (artist: PinnedServerItem) => void;
  onOpenArtistByName: (artistName: string, track?: Track) => void;
  onOpenAlbum: (album: LiveAlbumItem) => void;
  onOpenGenre: (genre?: string) => void;
  onOpenAddArtist: () => void;
  onOpenFavorites: () => void;
  onOpenPlaylist: (id: string) => void;
  onOpenPlaylists: () => void;
  onCreatePlaylist: () => void;
}

// ---------------------------------------------------------------------------
// Mixes from the catalogue: same mix all day, new one tomorrow
// ---------------------------------------------------------------------------
function dayRandom(): () => number {
  const d = new Date();
  let seed = d.getFullYear() * 1000 + d.getMonth() * 40 + d.getDate();
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
/** Shuffled, with at most `perArtist` songs of one artist. */
function mixOf(pool: Track[], random: () => number, perArtist = 4, size = 25): Track[] {
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const used = new Map<string, number>();
  return shuffled
    .filter((t) => {
      const n = used.get(t.artist) || 0;
      used.set(t.artist, n + 1);
      return n < perArtist;
    })
    .slice(0, size);
}

interface Mix {
  title: string;
  note: string;
  tracks: Track[];
}
function buildMixes(tracks: Track[], likedTracks: Track[], listened: Record<string, number>): Mix[] {
  const random = dayRandom();
  const favourites = new Set(
    [...Object.entries(listened).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name]) => name), ...likedTracks.slice(0, 30).map((t) => t.artist.toLowerCase())]
  );
  const known = tracks.filter((t) => favourites.has(t.artist.toLowerCase()));
  return [
    { title: 'Your daily mix', note: 'From artists you play and like', tracks: mixOf(known, random, 8) },
    { title: 'Sing along', note: 'Songs with synced lyrics', tracks: mixOf(tracks.filter((t) => t.synced), random) },
    { title: 'New to you', note: 'Artists you haven’t played yet', tracks: mixOf(tracks.filter((t) => !favourites.has(t.artist.toLowerCase())), random) },
    { title: 'Throwback', note: 'Released before 2010', tracks: mixOf(tracks.filter((t) => t.year > 0 && t.year < 2010), random, 10) },
    { title: 'This decade', note: 'Released since 2020', tracks: mixOf(tracks.filter((t) => t.year >= 2020), random) },
  ]
    .filter((m) => m.tracks.length >= 8)
    .slice(0, 4);
}

const coversOf = (tracks: Track[]) => [...new Set(tracks.map((t) => t.coverUrl).filter(Boolean))];

const PlayGlyph: React.FC<{ on: boolean; className?: string }> = ({ on, className = 'w-6 h-6' }) =>
  on ? <Pause className={`${className} fill-current`} aria-hidden="true" /> : <Play className={`${className} fill-current translate-x-[1px]`} aria-hidden="true" />;

/** Genres as an index: one line each, the picture turns into a record under the pointer. */
export const GenreIndex: React.FC<{ genres: GenreItem[]; onOpen: (name: string) => void }> = ({ genres, onOpen }) => (
  <ul className="genre-index">
    {genres.map((g) => (
      <li key={g.id}>
        <button type="button" onClick={() => onOpen(g.name)} className="genre-line">
          <span className="genre-pic" aria-hidden="true">
            <img src={sizedImage(g.imageUrl, 160)} alt="" loading="lazy" onError={hideBrokenImage} />
          </span>
          <span className="genre-name">{g.name}</span>
          <ArrowRight className="genre-go" aria-hidden="true" />
        </button>
      </li>
    ))}
  </ul>
);

// ---------------------------------------------------------------------------
// Charts: Indonesia, Global and one tab per main genre
// ---------------------------------------------------------------------------
const CHART_GENRES = ['Pop', 'Rap/Hip Hop', 'Rock', 'R&B', 'Dance', 'Alternative', 'Asian Music'];
const CHART_PREVIEW = 10;

const Charts: React.FC<{
  data: LiveHomeDiscovery;
  isLoading: boolean;
  onRefresh: () => void;
  renderRow: (track: Track, index: number) => React.ReactNode;
}> = ({ data, isLoading, onRefresh, renderRow }) => {
  const [tab, setTab] = useState<'id' | 'global' | number>(data.topIndonesia.length > 0 ? 'id' : 'global');
  const [showAll, setShowAll] = useState(false);
  const [genreTracks, setGenreTracks] = useState<Record<number, Track[] | 'error'>>({});
  const [attempt, setAttempt] = useState(0);

  const genres = useMemo(() => {
    const main = CHART_GENRES.flatMap((name) => data.genres.find((g) => g.name === name) || []);
    return main.length > 0 ? main : data.genres.slice(0, 6);
  }, [data.genres]);

  useEffect(() => {
    if (typeof tab !== 'number') return;
    const controller = new AbortController();
    fetchGenreChart(tab, controller.signal).then(
      (chart) => setGenreTracks((prev) => ({ ...prev, [tab]: chart.tracks })),
      () => {
        if (!controller.signal.aborted) setGenreTracks((prev) => ({ ...prev, [tab]: 'error' }));
      }
    );
    return () => controller.abort();
  }, [tab, attempt]);

  const tabs: Array<{ id: 'id' | 'global' | number; label: string }> = [
    ...(data.topIndonesia.length > 0 ? [{ id: 'id' as const, label: 'Indonesia' }] : []),
    ...(data.topGlobal.length > 0 ? [{ id: 'global' as const, label: 'Global' }] : []),
    ...genres.map((g) => ({ id: g.id, label: g.name })),
  ];
  const list = tab === 'id' ? data.topIndonesia : tab === 'global' ? data.topGlobal : genreTracks[tab];
  const rows = Array.isArray(list) ? list.slice(0, showAll ? undefined : CHART_PREVIEW) : null;

  return (
    <Section
      title="Charts"
      note={tab === 'id' ? 'Most played on Apple Music Indonesia' : 'Most played on Deezer'}
      action={
        <button type="button" onClick={onRefresh} disabled={isLoading} aria-label="Refresh Home" title="Refresh" className="icon-btn k-press">
          <RotateCw className={`w-[18px] h-[18px] ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      }
    >
      <Tabs
        label="Charts"
        items={tabs}
        value={tab}
        onChange={(id) => {
          setTab(id);
          setShowAll(false);
        }}
        className="mb-2"
      />

      {list === 'error' ? (
        <StateMessage
          error
          title="Couldn’t load this chart"
          message="Check your connection, then try again."
          action={{
            label: 'Try again',
            onClick: () => {
              setGenreTracks(({ [tab as number]: _failed, ...rest }) => rest);
              setAttempt((n) => n + 1);
            },
          }}
        />
      ) : list && list.length === 0 ? (
        <StateMessage title="This chart is empty right now" message="Try another tab." />
      ) : (
        <>
          <ol key={String(tab)} className="rows-2 k-fade-in" style={{ '--rows': Math.ceil((rows?.length || CHART_PREVIEW) / 2) } as React.CSSProperties}>
            {rows ? rows.map(renderRow) : <TrackRowSkeleton count={CHART_PREVIEW} />}
          </ol>
          {list && list.length > CHART_PREVIEW && (
            <Button className="mt-5" onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Show less' : `Show all ${list.length}`}
            </Button>
          )}
        </>
      )}
    </Section>
  );
};

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
interface CrateRecord extends CrateEntry {
  label: string;
  artist: string;
  song?: Track;
  album?: LiveAlbumItem;
  mix?: Mix;
}

export const HomeFeed: React.FC<HomeFeedProps> = ({
  data,
  isLoading,
  hasError,
  onRefresh,
  tracks,
  recentTracks,
  likedTracks,
  artistListeningSec,
  pinnedServers,
  playlists,
  favoritesName,
  favoritesCoverUrl,
  activeTrack,
  isPlaying,
  onSelectTrack,
  onTogglePlay,
  isLikedTrack,
  onToggleLikeTrack,
  onOpenSavedArtist,
  onOpenArtistByName,
  onOpenAlbum,
  onOpenGenre,
  onOpenAddArtist,
  onOpenFavorites,
  onOpenPlaylist,
  onOpenPlaylists,
  onCreatePlaylist,
}) => {
  const playItem = (track: Track) => (isSameTrack(track, activeTrack) ? onTogglePlay() : onSelectTrack(track));

  // Mixes keep their order while you listen (stats change every few seconds)
  const listenedKey = Object.keys(artistListeningSec).length;
  const mixes = useMemo(
    () => buildMixes(tracks, likedTracks, artistListeningSec),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracks, likedTracks.length, listenedKey]
  );
  const collections = useMemo(
    () =>
      CATALOG_ALBUMS.map((artist) => ({ artist, count: tracks.filter((t) => t.category === artist.id).length }))
        .filter((c) => c.count > 0)
        .sort((a, b) => b.count - a.count),
    [tracks]
  );

  const crate = useMemo<CrateRecord[]>(() => {
    if (!data) {
      // No charts: the day's mixes stand in the crate
      return hasError ? mixes.map((m) => ({ id: m.title, title: m.title, image: m.tracks[0].coverUrl, label: 'Today’s mix', artist: m.note, mix: m })) : [];
    }
    const song = (label: string, t?: Track) => (t ? [{ id: `${label}-${t.id}`, title: t.title, image: t.coverUrl, label, artist: t.artist, song: t }] : []);
    return [
      ...song('No. 1 in Indonesia', data.topIndonesia[0]),
      ...song('No. 1 worldwide', data.topGlobal[0]),
      ...data.newAlbums.slice(0, 12).map((a) => ({ id: a.id, title: a.name, image: a.imageUrl, label: 'New album', artist: a.artist, album: a })),
    ];
  }, [data, hasError, mixes]);

  const recents = recentTracks.length >= 4 ? recentTracks : [...recentTracks, ...(mixes[0]?.tracks || []).filter((t) => !recentTracks.some((r) => isSameTrack(r, t)))];

  const isOn = (list: Track[]) => list.some((t) => isSameTrack(t, activeTrack));

  return (
    <Page label="Home">
      <h1 className="sr-only">Home</h1>

      {crate.length > 0 ? (
        <Crate
          items={crate}
          label="Charts and new albums"
          renderCopy={(r) => {
            const list = r.mix?.tracks || (r.song ? [r.song] : []);
            const active = isOn(list);
            return (
              <>
                <p className="text-[0.9375rem] font-semibold text-accent-text">{r.label}</p>
                <Display as="h2">{r.title}</Display>
                {r.mix ? (
                  <p className="text-lg text-muted">{r.artist}</p>
                ) : (
                  <button type="button" onClick={() => onOpenArtistByName(r.artist, r.song)} className="link block max-w-full truncate text-lg font-medium text-muted hover:text-ink">
                    {r.artist}
                  </button>
                )}
                <div className="flex items-center gap-2 pt-4">
                  {r.album ? (
                    <Button tone="primary" onClick={() => onOpenAlbum(r.album!)}>
                      Open album
                    </Button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => (active ? onTogglePlay() : onSelectTrack(list[0], r.mix?.tracks))}
                      className="play-btn k-press"
                      aria-label={`${active && isPlaying ? 'Pause' : 'Play'} ${r.title}`}
                    >
                      <PlayGlyph on={active && isPlaying} />
                    </button>
                  )}
                  {r.song && <TrackMenu track={r.song} alwaysVisible />}
                </div>
              </>
            );
          }}
        />
      ) : (
        <div className="crate" role="status" aria-label="Loading charts">
          <div className="crate-stage">
            <div className="crate-item skeleton" />
          </div>
          <div className="crate-copy !gap-4">
            <span className="block h-4 w-32 rounded-full skeleton" />
            <span className="block h-14 w-4/5 rounded-[3px] skeleton" />
            <span className="block h-5 w-1/3 rounded-full skeleton" />
          </div>
        </div>
      )}

      <SlideSection size="s" title={recentTracks.length > 0 ? 'Jump back in' : 'Quick picks'}>
        <SleeveItem title={favoritesName} note={songCount(likedTracks.length)} art={<FavoritesCover coverUrl={favoritesCoverUrl} />} onClick={onOpenFavorites} />
        {recents.slice(0, 16).map((t) => {
          const on = isSameTrack(t, activeTrack) && isPlaying;
          return <SleeveItem key={t.id} title={t.title} note={t.artist} image={t.coverUrl} out={on} ariaLabel={`${on ? 'Pause' : 'Play'} ${t.title} by ${t.artist}`} onClick={() => playItem(t)} />;
        })}
      </SlideSection>

      {!data ? (
        hasError ? (
          <StateMessage
            error
            className=""
            title="Couldn’t load the charts"
            message="Your library and the catalogue still work. Check your connection, then try again."
            action={{ label: 'Try again', onClick: onRefresh }}
          />
        ) : (
          <ol className="rows-2" aria-hidden="true">
            <TrackRowSkeleton count={10} />
          </ol>
        )
      ) : (
        <Charts
          data={data}
          isLoading={isLoading}
          onRefresh={onRefresh}
          renderRow={(t, i) => (
            <TrackRow
              key={t.id}
              track={t}
              index={i}
              isActive={isSameTrack(t, activeTrack)}
              isPlaying={isPlaying}
              isLiked={isLikedTrack(t.id)}
              onPlay={() => playItem(t)}
              onToggleLike={() => onToggleLikeTrack(t)}
              onOpenArtist={() => onOpenArtistByName(t.artist, t)}
            />
          )}
        />
      )}

      {mixes.length > 0 && (
        <Section title="Today’s mixes" note="Picked fresh every day from the Kasatune catalogue">
          <div className="mix-grid">
            {mixes.map((m) => {
              const active = isOn(m.tracks);
              return (
                <button
                  key={m.title}
                  type="button"
                  className="mix text-left"
                  data-active={active}
                  onClick={() => (active ? onTogglePlay() : onSelectTrack(m.tracks[0], m.tracks))}
                  aria-label={`${active && isPlaying ? 'Pause' : 'Play'} ${m.title}`}
                >
                  <Fan covers={coversOf(m.tracks)} />
                  <span className="flex items-center gap-2 mt-4 font-bold text-[1.0625rem] tracking-[-0.02em]">
                    <PlayGlyph on={active && isPlaying} className="w-3.5 h-3.5 flex-shrink-0 text-accent-text" />
                    {m.title}
                  </span>
                  <span className="t-note block mt-0.5">{m.note}</span>
                </button>
              );
            })}
          </div>
        </Section>
      )}

      {collections.length > 0 && (
        <SlideSection kind="spines" title="Full collections" note="Artists whose songs are all ready to play in Kasatune">
          {collections.map(({ artist, count }) => (
            <button key={artist.id} type="button" onClick={() => onOpenSavedArtist(artist)} aria-label={`${artist.artist}, ${songCount(count)}`}>
              <img src={sizedImage(artist.imageUrl, 400)} alt="" loading="lazy" onError={hideBrokenImage} />
              <span>
                {artist.artist} <small>{count}</small>
              </span>
            </button>
          ))}
        </SlideSection>
      )}

      {pinnedServers.length > 0 && (
        <SlideSection kind="artists"
          title="Your artists"
          action={
            <Button onClick={onOpenAddArtist}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add
            </Button>
          }
        >
          {pinnedServers.map((srv) => (
            <ArtistDisc key={srv.id} imageUrl={srv.imageUrl} name={srv.name} onClick={() => onOpenSavedArtist(srv)} />
          ))}
        </SlideSection>
      )}

      {playlists.length > 0 && (
        <SlideSection title="Your playlists" action={<Button onClick={onOpenPlaylists}>See all</Button>}>
          {playlists.map((p) => (
            <SleeveItem key={p.id} title={p.name} note={songCount(p.tracks.length)} art={<PlaylistCover playlist={p} />} onClick={() => onOpenPlaylist(p.id)} />
          ))}
          <EmptySleeve title="Create playlist" icon={<Plus className="w-7 h-7" aria-hidden="true" />} onClick={onCreatePlaylist} />
        </SlideSection>
      )}

      {(pinnedServers.length === 0 || playlists.length === 0) && (
        <section aria-label="Set up your collection" className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {pinnedServers.length === 0 && (
            <StateMessage className="" title="Save your favorite artists" message="They’ll be one tap away here." action={{ label: 'Find artists', onClick: onOpenAddArtist }} />
          )}
          {playlists.length === 0 && (
            <StateMessage className="" title="Make your first playlist" message="Collect songs for any mood." action={{ label: 'Create playlist', onClick: onCreatePlaylist }} />
          )}
        </section>
      )}

      {data && data.topArtists.length > 0 && (
        <SlideSection kind="artists" title="Popular artists" note="On the worldwide chart right now">
          {data.topArtists.map((a) => (
            <ArtistDisc key={a.id} imageUrl={a.imageUrl} name={a.name} onClick={() => onOpenArtistByName(a.name)} />
          ))}
        </SlideSection>
      )}

      {data && data.genres.length > 0 && (
        <Section title="Genres" action={<Button onClick={() => onOpenGenre()}>See all</Button>}>
          <GenreIndex genres={data.genres.slice(0, 12)} onOpen={onOpenGenre} />
        </Section>
      )}
    </Page>
  );
};
