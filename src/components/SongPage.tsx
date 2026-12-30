/**
 * SongPage: every page that is a list of songs.
 *   artist      the portrait runs to the page edge with the name over it, then songs and records
 *   album / playlist   a sleeve with its record half out
 *   Liked Songs        part of Collection, so it keeps those words on top
 */
import React, { useEffect, useState } from 'react';
import { MoreHorizontal, Pause, Pencil, Play, Shuffle, Trash2 } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import {
  fetchArtistAlbums,
  fetchArtistPortraitPhoto,
  isArtistPortraitUrl,
  isSameTrack,
  isValidImageUrl,
  type LiveAlbumItem,
} from '../api/liveSearch';
import { SECTION_ARTISTS } from '../data/sections';
import { DEFAULT_FAVORITES_DESCRIPTION, type CustomPlaylistData } from '../hooks/useCustomPlaylist';
import type { UserPlaylist } from '../hooks/usePlaylists';
import { mainArtist, sameArtist } from '../utils/songIdentity';
import { CATALOG_ALBUMS, type PinnedServerItem } from './AddAlbumModal';
import { CollectionHead, songCount, type CollectionTab } from './Collection';
import { FavoritesCover, PlaylistCover } from './Covers';
import { Button, StateMessage } from './Feedback';
import { TrackRow, TrackRowSkeleton } from './TrackRow';
import { hideBrokenImage, Sleeve } from './ui/Art';
import { Display, Page, SleeveItem } from './ui/Layout';
import { SlideSection } from './ui/SlideSection';

interface SongPageProps {
  /** The song in the player. */
  track: BackendRadioheadTrack;
  tracks: BackendRadioheadTrack[];
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSelectTrack: (track: BackendRadioheadTrack) => void;
  section: string;
  entity: PinnedServerItem | null;
  playlist: UserPlaylist | null;
  favorites: CustomPlaylistData;
  favoritesName: string;
  collectionCounts: Record<CollectionTab, number>;
  onCollectionTab: (tab: CollectionTab) => void;
  isLikedTrack: (trackId: string) => boolean;
  onToggleLikeTrack: (track: BackendRadioheadTrack) => void;
  isShuffle: boolean;
  onToggleShuffle: () => void;
  pinnedServers: PinnedServerItem[];
  onTogglePinArtist: (artist: PinnedServerItem) => void;
  /** Name and photo of the open playlist or of Liked Songs. */
  onEdit: () => void;
  onDeletePlaylist: (id: string) => void;
  onOpenAlbum: (album: LiveAlbumItem) => void;
  onOpenArtist: (name: string, track?: BackendRadioheadTrack) => void;
  isLoadingTracks: boolean;
  hasLoadError: boolean;
  onRetryLoad: () => void;
}

const CATALOG_ARTIST_IDS = ['richbrian', 'sheilaon7', 'radiohead', 'playboicarti', 'drake', 'brunomars', 'jkt48', 'leserafim', 'twice', 'aespa', 'vander', 'akumanoko'];

const ARTIST_PREVIEW = 10;

export const SongPage: React.FC<SongPageProps> = ({
  track,
  tracks,
  isPlaying,
  onTogglePlay,
  onSelectTrack,
  section,
  entity,
  playlist,
  favorites,
  favoritesName,
  collectionCounts,
  onCollectionTab,
  isLikedTrack,
  onToggleLikeTrack,
  isShuffle,
  onToggleShuffle,
  pinnedServers,
  onTogglePinArtist,
  onEdit,
  onDeletePlaylist,
  onOpenAlbum,
  onOpenArtist,
  isLoadingTracks,
  hasLoadError,
  onRetryLoad,
}) => {
  const isFavorites = section === 'favorites';
  const isArtist =
    !playlist &&
    !isFavorites &&
    entity?.type !== 'album' &&
    (entity?.type === 'artist' ||
      CATALOG_ARTIST_IDS.includes(section) ||
      section.startsWith('online-artist-') ||
      (tracks.length > 2 && tracks.every((t) => sameArtist(mainArtist(t.artist), mainArtist(tracks[0].artist)))));

  const artistName =
    entity?.name ||
    entity?.artist ||
    // One song's credit line can name guests: the page belongs to the main artist
    (isArtist ? SECTION_ARTISTS[section] || (tracks.length > 0 ? mainArtist(tracks[0].artist) : '') : '') ||
    tracks[0]?.artist ||
    'Artist';
  const albumArtist = entity?.artist || tracks[0]?.artist || '';
  const albumTitle = entity?.albumTitle || entity?.name || tracks[0]?.album || 'Album';
  const coverImage = (isValidImageUrl(entity?.imageUrl) ? entity?.imageUrl : '') || tracks[0]?.coverUrl || '';
  const year = entity?.year || tracks[0]?.year;

  const savedArtist = pinnedServers.find((s) => s.id === section || s.name.toLowerCase() === artistName.toLowerCase());
  // Pages opened by id belong to exactly that artist, whoever else has the name
  const artistDeezerId = /^online-artist-dz-(\d+)$/.exec(section)?.[1];

  // A real portrait for the artist page, instead of an album cover
  const [portrait, setPortrait] = useState<string | null>(null);
  useEffect(() => {
    if (!isArtist) return setPortrait(null);
    if (isArtistPortraitUrl(entity?.imageUrl)) return setPortrait(entity!.imageUrl);
    const lowerName = artistName.trim().toLowerCase();
    const catalog =
      !artistDeezerId &&
      CATALOG_ALBUMS.find((c) => isArtistPortraitUrl(c.imageUrl) && (c.id === section || c.artist.toLowerCase() === lowerName || c.name.toLowerCase() === lowerName));
    if (catalog) return setPortrait(catalog.imageUrl);

    const controller = new AbortController();
    setPortrait(null);
    fetchArtistPortraitPhoto(artistName, controller.signal, artistDeezerId).then(
      (url) => {
        if (!controller.signal.aborted && url) setPortrait(url);
      },
      () => {} // the cover image stays
    );
    return () => controller.abort();
  }, [isArtist, artistName, artistDeezerId, section, entity?.imageUrl]);

  const [discography, setDiscography] = useState<LiveAlbumItem[]>([]);
  useEffect(() => {
    setDiscography([]);
    if (!isArtist || !artistName) return;
    const controller = new AbortController();
    fetchArtistAlbums(artistName, artistDeezerId, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setDiscography(items.slice(0, 12));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isArtist, artistName, artistDeezerId]);

  // An artist can have over a hundred songs: the records should not be buried under them
  const [showAll, setShowAll] = useState(false);
  useEffect(() => setShowAll(false), [section]);
  const isCut = isArtist && !showAll && tracks.length > ARTIST_PREVIEW + 3;

  const heroImage = portrait || coverImage;
  const isHere = tracks.some((t) => isSameTrack(t, track));
  const isOn = isPlaying && isHere;
  const playAll = () => (isHere ? onTogglePlay() : tracks[0] && onSelectTrack(tracks[0]));

  const actions = (
    <div className="flex items-center gap-1.5">
      <button type="button" onClick={playAll} disabled={tracks.length === 0} className="play-btn k-press mr-2" aria-label={isOn ? 'Pause' : 'Play all'} title={isOn ? 'Pause' : 'Play all'}>
        {isOn ? <Pause className="w-6 h-6 fill-current" aria-hidden="true" /> : <Play className="w-6 h-6 fill-current translate-x-[1px]" aria-hidden="true" />}
      </button>
      {isArtist && (
        <button
          type="button"
          aria-pressed={Boolean(savedArtist)}
          onClick={() =>
            onTogglePinArtist(savedArtist || { ...(entity || { id: section, name: artistName, artist: artistName, albumTitle: '' }), imageUrl: heroImage, type: 'artist' })
          }
          className={`btn k-press ${savedArtist ? 'btn-neutral text-accent-text' : 'btn-neutral'}`}
        >
          {savedArtist ? 'Following' : 'Follow'}
        </button>
      )}
      <button type="button" onClick={onToggleShuffle} aria-pressed={isShuffle} className="icon-btn k-press !w-11 !h-11" title="Shuffle" aria-label="Shuffle">
        <Shuffle className="w-5 h-5" aria-hidden="true" />
      </button>
      {(playlist || isFavorites) && (
        <button type="button" onClick={onEdit} className="icon-btn k-press !w-11 !h-11" title="Edit" aria-label="Edit name and photo">
          <Pencil className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      )}
      {playlist && (
        <button type="button" onClick={() => onDeletePlaylist(playlist.id)} className="icon-btn k-press !w-11 !h-11 hover:!text-danger" title="Delete playlist" aria-label={`Delete playlist ${playlist.name}`}>
          <Trash2 className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      )}
    </div>
  );

  const list =
    tracks.length > 0 ? (
      <ol className="enter">
        {(isCut ? tracks.slice(0, ARTIST_PREVIEW) : tracks).map((t, i) => (
          <TrackRow
            key={t.id}
            track={t}
            index={i}
            isActive={isSameTrack(t, track)}
            isPlaying={isPlaying}
            isLiked={isLikedTrack(t.id)}
            onPlay={() => (isSameTrack(t, track) ? onTogglePlay() : onSelectTrack(t))}
            onToggleLike={() => onToggleLikeTrack(t)}
            onOpenArtist={isArtist ? undefined : () => onOpenArtist(t.artist, t)}
            showAlbum={isArtist || Boolean(playlist) || isFavorites}
            playlistId={playlist?.id}
          />
        ))}
      </ol>
    ) : playlist ? (
      <StateMessage
        title="This playlist is empty"
        message={
          <>
            Open <MoreHorizontal className="inline w-5 h-5 text-ink" aria-label="the menu" /> on any song, then choose Add to playlist.
          </>
        }
      />
    ) : isFavorites ? (
      <StateMessage title="No liked songs yet" message="Tap the heart on any song to save it here." />
    ) : hasLoadError ? (
      <StateMessage error title="Couldn’t load the songs" message="Check your connection, then try again." action={{ label: 'Try again', onClick: onRetryLoad }} />
    ) : isLoadingTracks ? (
      <ol role="status" aria-label="Loading songs">
        <TrackRowSkeleton count={8} />
      </ol>
    ) : (
      <StateMessage title="No songs found" message="We couldn’t find songs for this page." />
    );

  if (isArtist) {
    return (
      <Page label={`Artist: ${artistName}`}>
        <header className="artist-hero -mt-6">
          {heroImage && <img key={heroImage} src={heroImage} alt="" fetchPriority="high" referrerPolicy="no-referrer" className="artist-photo" onError={hideBrokenImage} />}
          <div className="artist-copy space-y-5">
            <Display>{artistName}</Display>
            {actions}
          </div>
        </header>
        <section aria-label="Popular songs" className="-mt-4">
          <h2 className="t-title mb-3">Most played</h2>
          {list}
          {isCut && (
            <Button className="mt-5" onClick={() => setShowAll(true)}>
              Show all {tracks.length}
            </Button>
          )}
        </section>
        {discography.length > 0 && (
          <SlideSection title="Records">
            {discography.map((a) => (
              <SleeveItem key={a.id} title={a.name} note={a.year ? String(a.year) : undefined} image={a.imageUrl} onClick={() => onOpenAlbum(a)} />
            ))}
          </SlideSection>
        )}
      </Page>
    );
  }

  const title = playlist ? playlist.name : isFavorites ? favoritesName : albumTitle;
  const description = playlist
    ? playlist.description
    : isFavorites && favorites.description !== DEFAULT_FAVORITES_DESCRIPTION && favorites.description !== 'Daftar lagu favorit pilihan saya di Kasatune.'
      ? favorites.description
      : '';
  const sleeve = (
    <Sleeve
      image={playlist || isFavorites ? undefined : coverImage}
      art={playlist ? <PlaylistCover playlist={playlist} /> : isFavorites ? <FavoritesCover coverUrl={favorites.coverUrl} /> : undefined}
      label={tracks[0]?.coverUrl}
      size={400}
      out
      turning={isOn}
    />
  );

  return (
    <Page label={title}>
      {isFavorites && <CollectionHead tab="favorites" onTab={onCollectionTab} counts={collectionCounts} />}
      <header className="record-head enter">
        {playlist || isFavorites ? (
          <button type="button" onClick={onEdit} className="record-edit group" aria-label="Change photo and name" title="Change photo and name">
            {sleeve}
            <span className="record-edit-hint" aria-hidden="true">
              <Pencil className="w-6 h-6" />
            </span>
          </button>
        ) : (
          sleeve
        )}
        <div className="min-w-0 flex-1 space-y-3">
          <Display as={isFavorites ? 'h2' : 'h1'} fit={fitStep(title)}>
            {title}
          </Display>
          {description && <p className="text-[0.9375rem] leading-relaxed max-w-[56ch] break-words">{description}</p>}
          <p className="t-note tabular-nums">
            {!playlist && !isFavorites && albumArtist && (
              <>
                <button type="button" onClick={() => onOpenArtist(albumArtist, tracks[0])} className="link font-semibold text-ink">
                  {albumArtist}
                </button>
                {', '}
              </>
            )}
            {[!playlist && !isFavorites && year, (tracks.length > 0 || playlist || isFavorites) && songCount(tracks.length)].filter(Boolean).join(', ')}
          </p>
          <div className="pt-2">{actions}</div>
        </div>
      </header>
      <section aria-label="Songs">{list}</section>
    </Page>
  );
};

/** Beside a sleeve there is less room than across the page. */
const fitStep = (title: string): 's' | 'm' | 'l' | 'xl' => (title.length <= 9 ? 'm' : title.length <= 34 ? 'l' : 'xl');
