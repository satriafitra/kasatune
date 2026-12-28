/**
 * HomeFeed: the Home page. Everything on it is real data:
 *   charts, new albums, chart artists and genres   /api/music (Apple Music, Deezer)
 *   collections and mixes                          the Kasatune catalogue
 *   quick picks, playlists, saved artists          this account
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Pause, Play, Plus, RotateCw } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import type { UserPlaylist } from '../hooks/usePlaylists';
import {
  fetchGenreChart,
  isSameTrack,
  isValidImageUrl,
  type GenreItem,
  type LiveAlbumItem,
  type LiveHomeDiscovery,
} from '../api/liveSearch';
import { sizedImage } from '../utils/format';
import { CATALOG_ALBUMS, type PinnedServerItem } from './AddAlbumModal';
import { Button, StateMessage } from './Feedback';
import { FavoritesCover, PlaylistCover } from './PlaylistsHub';
import { TrackMenu } from './TrackMenu';
import { hideBrokenImage, TrackRow, TrackRowSkeleton } from './TrackRow';

type Track = BackendRadioheadTrack;

interface HomeFeedProps {
  data: LiveHomeDiscovery | null;
  isLoading: boolean;
  hasError: boolean;
  onRefresh: () => void;
  userName?: string;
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

function greeting(hour: number): string {
  if (hour >= 4 && hour < 11) return 'Good morning';
  if (hour >= 11 && hour < 16) return 'Good afternoon';
  return 'Good evening';
}

const SHELF =
  'flex items-start overflow-x-auto k-shelf snap-x snap-proximity scroll-px-4 -mx-4 px-4 sm:-mx-3 sm:px-3 sm:scroll-px-3 custom-scrollbar gap-3 sm:gap-5 -mt-2 pt-2 pb-3';
const LINK = 'k-press h-9 text-[13px] font-medium text-[var(--k-muted)] hover:text-[var(--k-ink)] flex items-center gap-0.5 flex-shrink-0';

const Section: React.FC<{ title: string; note?: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, note, action, children }) => (
  <section aria-label={title} className="k-section space-y-3 sm:space-y-4">
    <div className="flex items-end justify-between gap-4 min-h-9">
      <div className="min-w-0">
        <h2 className="text-[19px] sm:text-xl font-bold sm:font-semibold tracking-tight text-[var(--k-ink)]">{title}</h2>
        {note && <p className="text-[13px] text-[var(--k-muted)] mt-0.5">{note}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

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

const Mosaic: React.FC<{ covers: string[]; className?: string }> = ({ covers, className = '' }) => (
  <span className={`grid overflow-hidden bg-[var(--k-surface)] ${covers.length >= 4 ? 'grid-cols-2 grid-rows-2' : ''} ${className}`}>
    {covers.slice(0, covers.length >= 4 ? 4 : 1).map((c) => (
      <img key={c} src={sizedImage(c, 120)} alt="" loading="lazy" className="w-full h-full object-cover" onError={hideBrokenImage} />
    ))}
  </span>
);
const coversOf = (tracks: Track[]) => [...new Set(tracks.map((t) => t.coverUrl).filter(Boolean))];

const Circle: React.FC<{ imageUrl?: string; name: string; note?: string; onClick: () => void }> = ({ imageUrl, name, note, onClick }) => (
  <button type="button" onClick={onClick} className="k-avatar group snap-start flex flex-col items-center w-[96px] sm:w-[124px] flex-shrink-0 text-center">
    <span className="k-avatar-frame w-[88px] h-[88px] sm:w-[112px] sm:h-[112px] rounded-full overflow-hidden bg-[var(--k-surface)] flex items-center justify-center">
      {isValidImageUrl(imageUrl) ? (
        <img src={sizedImage(imageUrl, 160)} alt="" width={112} height={112} loading="lazy" className="w-full h-full object-cover" onError={hideBrokenImage} />
      ) : (
        <span className="text-lg font-semibold text-[var(--k-muted)] uppercase">{name.slice(0, 2)}</span>
      )}
    </span>
    <span className="mt-2.5 w-full text-[13px] font-medium leading-snug line-clamp-2 text-[var(--k-ink)] group-hover:text-[var(--k-accent)] transition-colors">{name}</span>
    {note && <span className="mt-0.5 text-xs text-[var(--k-muted)]">{note}</span>}
  </button>
);

// ---------------------------------------------------------------------------
// Charts: Indonesia, Global and one tab per main genre
// ---------------------------------------------------------------------------
const CHART_GENRES = ['Pop', 'Rap/Hip Hop', 'Rock', 'R&B', 'Dance', 'Alternative', 'Asian Music'];
const CHART_PREVIEW = 10;

const Charts: React.FC<{
  data: LiveHomeDiscovery;
  renderRow: (track: Track, index: number, list: Track[]) => React.ReactNode;
}> = ({ data, renderRow }) => {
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

  return (
    <Section title="Charts" note={tab === 'id' ? 'Most played on Apple Music Indonesia' : 'Most played on Deezer'}>
      <div className="flex gap-2 overflow-x-auto k-shelf -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap" role="tablist" aria-label="Charts">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id);
              setShowAll(false);
            }}
            className={`k-press h-9 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap flex-shrink-0 ${
              tab === t.id ? 'bg-[var(--k-ink)] text-[var(--k-canvas)]' : 'bg-[var(--k-hover)] text-[var(--k-ink)] hover:bg-[var(--k-track)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {list === 'error' ? (
        <StateMessage
          error
          className="py-10"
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
        <StateMessage className="py-10" title="This chart is empty right now" message="Try another tab." />
      ) : (
        <>
          <ol className="k-chart -mx-2 sm:mx-0 grid lg:grid-cols-2 gap-y-0.5 lg:gap-x-8">
            {list ? list.slice(0, showAll ? undefined : CHART_PREVIEW).map((t, i) => renderRow(t, i, list)) : <TrackRowSkeleton count={CHART_PREVIEW} />}
          </ol>
          {list && list.length > CHART_PREVIEW && (
            <Button className="h-10" onClick={() => setShowAll((v) => !v)}>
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
export const HomeFeed: React.FC<HomeFeedProps> = ({
  data,
  isLoading,
  hasError,
  onRefresh,
  userName,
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
  const now = new Date();
  const firstName = userName?.trim().split(/\s+/)[0] || '';

  const playItem = (track: Track) => (isSameTrack(track, activeTrack) ? onTogglePlay() : onSelectTrack(track));
  const playGlyph = (active: boolean, size = 'w-4 h-4') =>
    active && isPlaying ? (
      <Pause className={`${size} fill-current`} aria-hidden="true" />
    ) : (
      <Play className={`${size} fill-current translate-x-[1px]`} aria-hidden="true" />
    );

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

  const topIndonesia = data?.topIndonesia || [];
  const topGlobal = data?.topGlobal || [];
  const quickList = recentTracks.length >= 4 ? recentTracks : [...recentTracks, ...(mixes[0]?.tracks || []).filter((t) => !recentTracks.some((r) => isSameTrack(r, t)))].slice(0, 25);
  const quickTracks = quickList.slice(0, 7 - Math.min(3, playlists.length));

  const heroes = [
    { label: 'No. 1 in Indonesia', list: topIndonesia },
    { label: 'No. 1 worldwide', list: topGlobal },
  ].filter((h) => h.list.length > 0);

  const quickTile = 'k-press group w-full h-14 sm:h-16 flex items-center gap-3 rounded-xl overflow-hidden text-left bg-[var(--k-hover)] hover:bg-[var(--k-track)]';

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden select-none custom-scrollbar">
      <div className="k-page-in max-w-[1160px] mx-auto px-4 sm:px-8 pt-5 sm:pt-9 pb-[calc(150px+env(safe-area-inset-bottom))] md:pb-32 space-y-9 sm:space-y-12">
        <div className="space-y-5 sm:space-y-6">
          <header className="flex items-end justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-[var(--k-muted)]">{now.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
              <h1 className="text-[26px] sm:text-[36px] font-bold text-[var(--k-ink)] tracking-[-0.03em] leading-[1.1] break-words">
                {greeting(now.getHours())}
                {firstName ? `, ${firstName}` : ''}
              </h1>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Refresh Home"
              title="Refresh"
              className="k-press k-icon-btn w-10 h-10 rounded-full text-[var(--k-muted)] hover:text-[var(--k-ink)] flex items-center justify-center flex-shrink-0 disabled:opacity-50"
            >
              <RotateCw className={`w-[18px] h-[18px] ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
          </header>

          {/* Quick picks: liked songs, playlists and what you played last */}
          <ul className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" aria-label={recentTracks.length > 0 ? 'Jump back in' : 'Quick picks'}>
            <li>
              <button type="button" onClick={onOpenFavorites} className={quickTile}>
                <FavoritesCover coverUrl={favoritesCoverUrl} className="h-full aspect-square flex-shrink-0" />
                <span className="text-[13px] sm:text-sm font-semibold leading-tight line-clamp-2 pr-2 text-[var(--k-ink)]">{favoritesName}</span>
              </button>
            </li>
            {playlists.slice(0, 3).map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => onOpenPlaylist(p.id)} className={quickTile}>
                  <PlaylistCover playlist={p} className="h-full aspect-square flex-shrink-0" />
                  <span className="text-[13px] sm:text-sm font-semibold leading-tight line-clamp-2 pr-2 text-[var(--k-ink)]">{p.name}</span>
                </button>
              </li>
            ))}
            {quickTracks.map((t) => {
              const isActive = isSameTrack(t, activeTrack);
              return (
                <li key={t.id}>
                  <button type="button" onClick={() => playItem(t)} className={quickTile} aria-label={`${isActive && isPlaying ? 'Pause' : 'Play'} ${t.title} by ${t.artist}`}>
                    <span className="relative h-full aspect-square flex-shrink-0 bg-[var(--k-surface)]">
                      <img src={sizedImage(t.coverUrl, 64)} alt="" className="w-full h-full object-cover" onError={hideBrokenImage} />
                      <span
                        className={`absolute inset-0 flex items-center justify-center bg-black/50 text-white transition-opacity ${
                          isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        {playGlyph(isActive)}
                      </span>
                    </span>
                    <span className="min-w-0 pr-2">
                      <span className={`block text-[13px] sm:text-sm font-semibold leading-tight truncate ${isActive ? 'text-[var(--k-accent)]' : 'text-[var(--k-ink)]'}`}>{t.title}</span>
                      <span className="block text-xs text-[var(--k-muted)] truncate mt-0.5">{t.artist}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Charts block: loading, error or content */}
        {!data ? (
          hasError ? (
            <StateMessage
              error
              className="py-10 rounded-2xl bg-[var(--k-hover)]"
              title="Couldn’t load the charts"
              message="Your library and the catalogue below still work. Check your connection, then try again."
              action={{ label: 'Try again', onClick: onRefresh }}
            />
          ) : (
            <div className="space-y-9" role="status" aria-label="Loading charts">
              <div className="grid sm:grid-cols-2 gap-3 sm:gap-5">
                <div className="h-[190px] sm:h-[230px] rounded-[22px] k-skeleton" />
                <div className="hidden sm:block h-[230px] rounded-[22px] k-skeleton" />
              </div>
              <ol className="grid lg:grid-cols-2 lg:gap-x-8">
                <TrackRowSkeleton />
              </ol>
            </div>
          )
        ) : (
          <>
            <div className="flex sm:grid sm:grid-cols-2 gap-3 sm:gap-5 overflow-x-auto sm:overflow-visible k-shelf snap-x snap-mandatory scroll-px-4 -mx-4 px-4 sm:mx-0 sm:px-0">
              {heroes.map(({ label, list }, i) => {
                const t = list[0];
                const isActive = isSameTrack(t, activeTrack);
                return (
                  <article key={label} className="kasatune-on-photo relative snap-start w-[86vw] max-w-[420px] sm:w-auto sm:max-w-none flex-shrink-0 h-[190px] sm:h-[230px] rounded-[22px] overflow-hidden bg-[#15151A]">
                    <img
                      src={sizedImage(t.coverUrl, 600)}
                      alt=""
                      fetchPriority={i === 0 ? 'high' : 'auto'}
                      className="absolute inset-y-0 right-0 h-full aspect-square object-cover"
                      onError={hideBrokenImage}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0"
                      style={{ background: 'linear-gradient(90deg, #15151A 0%, #15151A 34%, rgba(21,21,26,0.72) 62%, rgba(21,21,26,0.12) 100%)' }}
                    />
                    <div className="relative h-full w-[72%] p-5 sm:p-6 flex flex-col">
                      <p className="text-[13px] font-medium text-white/75">{label}</p>
                      <h2 className="mt-1.5 text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] leading-[1.15] text-white line-clamp-2">{t.title}</h2>
                      <button type="button" onClick={() => onOpenArtistByName(t.artist, t)} className="k-link-underline self-start max-w-full truncate mt-1 text-sm text-white/75 hover:text-white">
                        {t.artist}
                      </button>
                      <div className="mt-auto flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => playItem(t)}
                          className="k-press h-11 pl-4 pr-5 rounded-full bg-[var(--k-accent)] hover:bg-[var(--k-accent-hover)] text-[#050507] text-[13px] font-semibold flex items-center gap-2"
                        >
                          {playGlyph(isActive)}
                          {isActive && isPlaying ? 'Pause' : 'Play'}
                        </button>
                        <span className="text-white">
                          <TrackMenu track={t} alwaysVisible />
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <Charts
              data={data}
              renderRow={(t, i, list) => (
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

            {data.newAlbums.length > 0 && (
              <Section title="New albums" note="The latest releases on the charts">
                <div className={SHELF}>
                  {data.newAlbums.map((a) => (
                    <button key={a.id} type="button" onClick={() => onOpenAlbum(a)} className="k-card group snap-start w-[140px] sm:w-[172px] flex-shrink-0 text-left">
                      <span className="k-card-art block aspect-square rounded-xl overflow-hidden bg-[var(--k-surface)]">
                        <img src={sizedImage(a.imageUrl, 260)} alt="" loading="lazy" className="w-full h-full object-cover" onError={hideBrokenImage} />
                      </span>
                      <span className="block mt-2.5 text-sm font-semibold text-[var(--k-ink)] line-clamp-2 leading-snug">{a.name}</span>
                      <span className="block text-xs text-[var(--k-muted)] truncate mt-0.5">{a.artist}</span>
                    </button>
                  ))}
                </div>
              </Section>
            )}
          </>
        )}

        {/* Mixes: wide rows, not another shelf of squares */}
        {mixes.length > 0 && (
          <Section title="Today’s mixes" note="Picked fresh every day from the Kasatune catalogue">
            <ul className="grid sm:grid-cols-2 gap-2.5 sm:gap-4">
              {mixes.map((m) => {
                const isActive = m.tracks.some((t) => isSameTrack(t, activeTrack));
                return (
                  <li key={m.title}>
                    <button
                      type="button"
                      onClick={() => (isActive ? onTogglePlay() : onSelectTrack(m.tracks[0], m.tracks))}
                      className="k-press group w-full flex items-center gap-4 p-2.5 rounded-2xl bg-[var(--k-hover)] hover:bg-[var(--k-track)] text-left"
                      aria-label={`${isActive && isPlaying ? 'Pause' : 'Play'} ${m.title}`}
                    >
                      <Mosaic covers={coversOf(m.tracks)} className="w-[76px] h-[76px] rounded-xl flex-shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[15px] font-semibold truncate ${isActive ? 'text-[var(--k-accent)]' : 'text-[var(--k-ink)]'}`}>{m.title}</span>
                        <span className="block text-[13px] text-[var(--k-muted)] leading-snug mt-0.5">{m.note}</span>
                      </span>
                      <span className="w-10 h-10 mr-1 rounded-full bg-[var(--k-ink)] text-[var(--k-canvas)] flex items-center justify-center flex-shrink-0">{playGlyph(isActive, 'w-3.5 h-3.5')}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {collections.length > 0 && (
          <Section title="In the Kasatune catalogue" note="Artists with a full collection ready to play">
            <div className={SHELF}>
              {collections.map(({ artist, count }) => (
                <button
                  key={artist.id}
                  type="button"
                  onClick={() => onOpenSavedArtist(artist)}
                  className="k-card kasatune-on-photo group snap-start relative w-[150px] h-[200px] sm:w-[184px] sm:h-[240px] flex-shrink-0 rounded-2xl overflow-hidden bg-[#15151A] text-left"
                >
                  <img src={sizedImage(artist.imageUrl, 400)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" onError={hideBrokenImage} />
                  <span aria-hidden="true" className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(5,5,7,0.88) 0%, rgba(5,5,7,0) 60%)' }} />
                  <span className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4">
                    <span className="block text-[15px] font-semibold text-white leading-tight line-clamp-2">{artist.artist}</span>
                    <span className="block text-xs text-white/75 mt-1 tabular-nums">
                      {count} {count === 1 ? 'song' : 'songs'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </Section>
        )}

        {pinnedServers.length > 0 && (
          <Section
            title="Your artists"
            action={
              <button type="button" onClick={onOpenAddArtist} className={LINK}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add
              </button>
            }
          >
            <div className={SHELF}>
              {pinnedServers.map((srv) => (
                <Circle key={srv.id} imageUrl={srv.imageUrl} name={srv.name} onClick={() => onOpenSavedArtist(srv)} />
              ))}
            </div>
          </Section>
        )}

        {playlists.length > 0 && (
          <Section
            title="Your playlists"
            action={
              <button type="button" onClick={onOpenPlaylists} className={LINK}>
                See all
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            }
          >
            <div className={SHELF}>
              {playlists.map((p) => (
                <button key={p.id} type="button" onClick={() => onOpenPlaylist(p.id)} className="k-card group snap-start w-[140px] sm:w-[172px] flex-shrink-0 text-left">
                  <PlaylistCover playlist={p} className="k-card-art aspect-square w-full rounded-xl" />
                  <span className="block mt-2.5 text-sm font-semibold text-[var(--k-ink)] truncate">{p.name}</span>
                  <span className="block text-xs text-[var(--k-muted)] mt-0.5">
                    {p.tracks.length} {p.tracks.length === 1 ? 'song' : 'songs'}
                  </span>
                </button>
              ))}
              <button type="button" onClick={onCreatePlaylist} className="k-card group snap-start w-[140px] sm:w-[172px] flex-shrink-0 text-left">
                <span className="k-card-art aspect-square w-full rounded-xl border border-dashed border-[var(--k-track)] flex items-center justify-center text-[var(--k-muted)] group-hover:text-[var(--k-ink)] transition-colors">
                  <Plus className="w-7 h-7" aria-hidden="true" />
                </span>
                <span className="block mt-2.5 text-sm font-semibold text-[var(--k-ink)]">Create playlist</span>
              </button>
            </div>
          </Section>
        )}

        {(pinnedServers.length === 0 || playlists.length === 0) && (
          <section aria-label="Set up your library" className="grid sm:grid-cols-2 gap-2.5 sm:gap-4">
            {pinnedServers.length === 0 && (
              <StateMessage
                className="py-7 rounded-2xl bg-[var(--k-hover)]"
                title="Save your favorite artists"
                message="They’ll be one tap away here."
                action={{ label: 'Find artists', onClick: onOpenAddArtist }}
              />
            )}
            {playlists.length === 0 && (
              <StateMessage
                className="py-7 rounded-2xl bg-[var(--k-hover)]"
                title="Make your first playlist"
                message="Collect songs for any mood."
                action={{ label: 'Create playlist', onClick: onCreatePlaylist }}
              />
            )}
          </section>
        )}

        {data && data.topArtists.length > 0 && (
          <Section title="Popular artists" note="On the worldwide chart right now">
            <div className={SHELF}>
              {data.topArtists.map((a) => (
                <Circle key={a.id} imageUrl={a.imageUrl} name={a.name} onClick={() => onOpenArtistByName(a.name)} />
              ))}
            </div>
          </Section>
        )}

        {data && data.genres.length > 0 && (
          <Section
            title="Browse by genre"
            action={
              <button type="button" onClick={() => onOpenGenre()} className={LINK}>
                See all
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            }
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
              {data.genres.slice(0, 8).map((g) => (
                <GenreTile key={g.id} genre={g} onClick={() => onOpenGenre(g.name)} />
              ))}
            </div>
          </Section>
        )}
      </div>
    </div>
  );
};

export const GenreTile: React.FC<{ genre: GenreItem; onClick: () => void }> = ({ genre, onClick }) => (
  <button type="button" onClick={onClick} className="k-press kasatune-on-photo group relative w-full h-[92px] sm:h-[112px] rounded-2xl overflow-hidden text-left bg-[#15151A]">
    <img src={sizedImage(genre.imageUrl, 260)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" onError={hideBrokenImage} />
    <span aria-hidden="true" className="absolute inset-0 bg-black/45 group-hover:bg-black/30 transition-colors" />
    <span className="absolute left-4 right-4 bottom-3 text-[15px] sm:text-base font-bold text-white leading-tight">{genre.name}</span>
  </button>
);
