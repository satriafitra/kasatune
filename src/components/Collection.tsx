/**
 * Collection: everything the listener keeps. Playlists stand in racks, artists
 * are records. Liked Songs has its own song page under the same words (SongPage).
 */
import React from 'react';
import { MoreHorizontal, Plus, X } from 'lucide-react';
import type { UserPlaylist } from '../hooks/usePlaylists';
import type { PinnedServerItem } from './AddAlbumModal';
import { FavoritesCover, PlaylistCover } from './Covers';
import { Button, StateMessage } from './Feedback';
import { ArtistDisc } from './ui/Art';
import { EmptySleeve, Page, SleeveItem, Tabs } from './ui/Layout';

export type CollectionTab = 'playlists' | 'favorites' | 'artists';
export const songCount = (n: number) => `${n} ${n === 1 ? 'song' : 'songs'}`;

/** The headline of the collection pages: its three parts, as words. */
export const CollectionHead: React.FC<{
  tab: CollectionTab;
  onTab: (tab: CollectionTab) => void;
  counts: Record<CollectionTab, number>;
  action?: React.ReactNode;
}> = ({ tab, onTab, counts, action }) => (
  <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
    <h1 className="sr-only">Collection</h1>
    <Tabs
      className="tabs-display"
      label="Collection"
      value={tab}
      onChange={onTab}
      items={[
        { id: 'playlists', label: 'Playlists', count: counts.playlists },
        { id: 'favorites', label: 'Liked Songs', count: counts.favorites },
        { id: 'artists', label: 'Artists', count: counts.artists },
      ]}
    />
    {action}
  </header>
);

interface CollectionProps {
  tab: 'playlists' | 'artists';
  onTab: (tab: CollectionTab) => void;
  counts: Record<CollectionTab, number>;
  playlists: UserPlaylist[];
  artists: PinnedServerItem[];
  favoritesName: string;
  favoritesCoverUrl?: string;
  /** Section that is playing, so its sleeve shows the record. */
  playingSection: string;
  onOpenPlaylist: (id: string) => void;
  onOpenFavorites: () => void;
  onCreatePlaylist: () => void;
  onOpenArtist: (artist: PinnedServerItem) => void;
  onRemoveArtist: (artist: PinnedServerItem) => void;
  onAddArtist: () => void;
}

export const Collection: React.FC<CollectionProps> = ({
  tab,
  onTab,
  counts,
  playlists,
  artists,
  favoritesName,
  favoritesCoverUrl,
  playingSection,
  onOpenPlaylist,
  onOpenFavorites,
  onCreatePlaylist,
  onOpenArtist,
  onRemoveArtist,
  onAddArtist,
}) => (
  <Page label="Collection">
    <CollectionHead
      tab={tab}
      onTab={onTab}
      counts={counts}
      action={
        <Button tone="primary" onClick={tab === 'playlists' ? onCreatePlaylist : onAddArtist}>
          <Plus className="w-4 h-4" strokeWidth={2.75} aria-hidden="true" />
          {tab === 'playlists' ? 'New playlist' : 'Add artist'}
        </Button>
      }
    />

    <div key={tab} className="enter">
      {tab === 'playlists' ? (
        <div className="space-y-9">
          <div className="rack">
            <SleeveItem
              board
              title={favoritesName}
              note={songCount(counts.favorites)}
              art={<FavoritesCover coverUrl={favoritesCoverUrl} />}
              out={playingSection === 'favorites'}
              onClick={onOpenFavorites}
            />
            {playlists.map((p) => (
              <SleeveItem
                key={p.id}
                board
                title={p.name}
                note={songCount(p.tracks.length)}
                art={<PlaylistCover playlist={p} />}
                out={playingSection === `playlist-${p.id}`}
                onClick={() => onOpenPlaylist(p.id)}
              />
            ))}
            <EmptySleeve board title="Create playlist" icon={<Plus className="w-8 h-8" aria-hidden="true" />} onClick={onCreatePlaylist} />
          </div>
          {playlists.length === 0 && (
            <p className="t-note max-w-[52ch]">
              To fill a playlist, open <MoreHorizontal className="inline w-5 h-5 text-ink" aria-label="the menu" /> on any song and choose <span className="font-bold text-ink">Add to playlist</span>.
            </p>
          )}
        </div>
      ) : artists.length === 0 ? (
        <StateMessage title="No saved artists yet" message="Save your favorite artists so you can jump back in anytime." action={{ label: 'Find artists', onClick: onAddArtist }} />
      ) : (
        <ul className="rack">
          {artists.map((a) => (
            <li key={a.id} className="group">
              <ArtistDisc imageUrl={a.imageUrl} name={a.name} onClick={() => onOpenArtist(a)} />
              <button type="button" onClick={() => onRemoveArtist(a)} className="icon-btn k-press disc-remove" aria-label={`Remove ${a.name}`} title="Remove artist">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  </Page>
);
