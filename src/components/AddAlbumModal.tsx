import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, Plus, Check, Loader2 } from 'lucide-react';
import { searchLiveArtists, isValidImageUrl, type LiveAlbumItem } from '../api/liveSearch';
import { DEMO } from '../demo/demoMode';
import { DEMO_ARTISTS, demoPinnedItem } from '../demo/demoData';

export interface PinnedServerItem {
  id: string; // e.g. 'richbrian', 'playboicarti', 'sheilaon7', 'radiohead', 'online-artist-13874291'
  name: string;
  artist: string;
  albumTitle: string;
  year?: number;
  imageUrl: string;
  trackCount?: number;
  collectionId?: number;
  type?: 'album' | 'artist';
  description?: string;
  categoryTag?: string;
}

const REAL_CATALOG_ALBUMS: PinnedServerItem[] = [
  {
    id: 'richbrian',
    name: 'Rich Brian',
    artist: 'Rich Brian',
    albumTitle: 'Popular Hits',
    year: 2024,
    imageUrl: 'https://cdn-images.dzcdn.net/images/artist/432a97f2d8da2aa987b7cc721936ea7e/1000x1000-000000-80-0-0.jpg',
    description: '2.8M monthly listeners • Verified by Spotify (edamame, C’est La Vie, Midsummer Madness, Gospel)',
    categoryTag: 'Hip-Hop / Rap',
    type: 'artist',
  },
  {
    id: 'playboicarti',
    name: 'Playboi Carti',
    artist: 'Playboi Carti',
    albumTitle: 'Popular Hits',
    year: 2020,
    imageUrl: 'https://cdn-images.dzcdn.net/images/artist/b90097972a60d9d8598a79a786be1a3a/1000x1000-000000-80-0-0.jpg',
    description: '40.5M monthly listeners • Verified by Spotify (Timeless, FE!N, Popular, Vamp Anthem, Magnolia)',
    categoryTag: 'Rage / Trap',
    type: 'artist',
  },
  {
    id: 'sheilaon7',
    name: 'Sheila On 7',
    artist: 'Sheila On 7',
    albumTitle: 'Complete Discography & Popular Hits',
    year: 1999,
    imageUrl: 'https://cdn-images.dzcdn.net/images/artist/9e6cc50e80a7dcb4dacc7eb15427335b/1000x1000-000000-80-0-0.jpg',
    description: '4.8M monthly listeners • Legendary pop rock band (Dan..., Sephia, Kita, Melompat Lebih Tinggi)',
    categoryTag: 'Indo Pop Rock',
    type: 'artist',
  },
  {
    id: 'radiohead',
    name: 'Radiohead',
    artist: 'Radiohead',
    albumTitle: '9 Studio Albums Collection',
    year: 1993,
    imageUrl: 'https://cdn-images.dzcdn.net/images/artist/0d58cfbc90f2e776608bcdc0c45a4711/1000x1000-000000-80-0-0.jpg',
    description: '28.3M monthly listeners • Verified by Spotify (Creep, No Surprises, Karma Police, High and Dry)',
    categoryTag: 'Alternative Rock',
    type: 'artist',
  },
  {
    id: 'drake',
    name: 'Drake',
    artist: 'Drake',
    albumTitle: 'Scorpion, Views & Hits',
    year: 2018,
    imageUrl: 'https://cdn-images.dzcdn.net/images/artist/eb0ed5b21d1ea5af021fc074ded0e91f/1000x1000-000000-80-0-0.jpg',
    description: '78.4M monthly listeners • Verified by Spotify (God\'s Plan, One Dance, Hotline Bling, Passionfruit)',
    categoryTag: 'Hip-Hop / Rap',
    type: 'artist',
  },
  {
    id: 'brunomars',
    name: 'Bruno Mars',
    artist: 'Bruno Mars',
    albumTitle: '24K Magic & Hits',
    year: 2016,
    imageUrl: 'https://cdn-images.dzcdn.net/images/artist/90f0b5b11df4f87ee878f38569b5995b/1000x1000-000000-80-0-0.jpg',
    description: '115.2M monthly listeners • Verified by Spotify (Die With A Smile, That\'s What I Like, 24K Magic)',
    categoryTag: 'Pop / R&B',
    type: 'artist',
  },
  {
    id: 'jkt48',
    name: 'JKT48 Official',
    artist: 'JKT48',
    albumTitle: 'Mahagita & Special Singles',
    year: 2024,
    imageUrl: 'https://cdn-images.dzcdn.net/images/artist/b7a76262974e9200f5612cd9f66c7394/1000x1000-000000-80-0-0.jpg',
    description: '2.1M monthly listeners • Rapsodi, Heavy Rotation, Fortune Cookie, Seventeen & Pesawat Kertas 365 Hari',
    categoryTag: 'Idol Pop',
    type: 'artist',
  },
  {
    id: 'leserafim',
    name: 'LE SSERAFIM',
    artist: 'LE SSERAFIM',
    albumTitle: 'UNFORGIVEN, ANTIFRAGILE & FEARLESS',
    year: 2023,
    imageUrl: 'https://cdn-images.dzcdn.net/images/artist/e789ab2d16cad9a738cd83722940512b/1000x1000-000000-80-0-0.jpg',
    description: '14.2M monthly listeners • Easy, Smart, Antifragile, Unforgiven, Fearless & Perfect Night',
    categoryTag: 'K-Pop',
    type: 'artist',
  },
  {
    id: 'twice',
    name: 'TWICE',
    artist: 'TWICE',
    albumTitle: 'Formula of Love & Hits',
    year: 2021,
    imageUrl: 'https://cdn-images.dzcdn.net/images/artist/1f4acadade675899b7f775ae4ac67faa/1000x1000-000000-80-0-0.jpg',
    description: '12.8M monthly listeners • What is Love?, Feel Special, FANCY, The Feels & Alcohol-Free',
    categoryTag: 'K-Pop',
    type: 'artist',
  },
  {
    id: 'aespa',
    name: 'aespa',
    artist: 'aespa',
    albumTitle: 'Supernova, Armageddon & Whiplash',
    year: 2024,
    imageUrl: 'https://cdn-images.dzcdn.net/images/artist/c963d7469a999feb764ad6f16c31dd74/1000x1000-000000-80-0-0.jpg',
    description: '15.6M monthly listeners • Supernova, Armageddon, Next Level, Savage, Drama & Whiplash',
    categoryTag: 'K-Pop / Hyperpop',
    type: 'artist',
  },
  {
    id: 'akumanoko',
    name: 'Ai Higuchi (ヒグチアイ)',
    artist: 'Ai Higuchi',
    albumTitle: '悪魔の子 (Akuma no Ko) & Hits',
    year: 2022,
    imageUrl: 'https://cdn-images.dzcdn.net/images/artist/43c22597a41ce14133086bcc1bc76853/1000x1000-000000-80-0-0.jpg',
    description: '3.7M monthly listeners • Original song, Attack on Titan Final Season Part 2 ending theme',
    categoryTag: 'J-Pop / Anime',
    type: 'artist',
  },
  {
    id: 'vander',
    name: 'vander! / vender!',
    artist: 'Vander (vandereism)',
    albumTitle: 'KING MOKONDO & Bencana Alam',
    year: 2025,
    imageUrl: '/covers/vander.jpg',
    description: '1.2M monthly listeners • Bencana Alam, King Mokondo & Vandereism album hits',
    categoryTag: 'Hip-Hop / Rap',
    type: 'artist',
  },
];

/** Built-in artists (showcase mode uses the fictional demo roster). */
export const CATALOG_ALBUMS: PinnedServerItem[] = DEMO ? DEMO_ARTISTS.map(demoPinnedItem) : REAL_CATALOG_ALBUMS;

interface AddAlbumModalProps {
  isOpen: boolean;
  onClose: () => void;
  pinnedServers: PinnedServerItem[];
  onTogglePin: (server: PinnedServerItem) => void;
  onSelectAndPin: (server: PinnedServerItem) => void;
}

export const AddAlbumModal: React.FC<AddAlbumModalProps> = ({
  isOpen,
  onClose,
  pinnedServers,
  onTogglePin,
  onSelectAndPin,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [onlineArtists, setOnlineArtists] = useState<LiveAlbumItem[]>([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);

  // Global Real-Time Live Online Search for Artists (Debounced 350ms)
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q || q.length < 2) {
      setOnlineArtists([]);
      setIsSearchingOnline(false);
      return;
    }

    const lowerQ = q.toLowerCase();
    const localMatches: LiveAlbumItem[] = CATALOG_ALBUMS.filter((c) => {
      const name = c.name.toLowerCase();
      const artist = c.artist.toLowerCase();
      const album = c.albumTitle.toLowerCase();
      const id = c.id.toLowerCase();
      return (
        name.includes(lowerQ) ||
        artist.includes(lowerQ) ||
        album.includes(lowerQ) ||
        id.includes(lowerQ) ||
        (lowerQ.includes('vender') && (id === 'vander' || name.includes('vender'))) ||
        (lowerQ.includes('vander') && (id === 'vander' || name.includes('vander')))
      );
    }).map((c) => ({
      id: c.id,
      name: c.name,
      artist: c.artist,
      albumTitle: c.albumTitle,
      imageUrl: c.imageUrl,
      type: 'artist' as const,
      genre: c.categoryTag || 'Verified Artist',
      description: c.description || 'Verified Kasatune artist',
    }));

    if (localMatches.length > 0) {
      setOnlineArtists(localMatches);
    }

    const controller = new AbortController();
    setIsSearchingOnline(true);

    const timeoutId = setTimeout(async () => {
      try {
        const results = await searchLiveArtists(q, controller.signal);
        const seen = new Set(localMatches.map((m) => m.name.toLowerCase().trim()));
        const combined = [...localMatches];
        for (const item of results) {
          const key = item.name.toLowerCase().trim();
          if (!seen.has(key)) {
            seen.add(key);
            combined.push(item);
          }
        }
        setOnlineArtists(combined);
      } catch {
        if (localMatches.length > 0) {
          setOnlineArtists(localMatches);
        } else {
          setOnlineArtists([]);
        }
      } finally {
        setIsSearchingOnline(false);
      }
    }, 350);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchQuery]);

  const hasOnlineResults = onlineArtists.length > 0;
  const isSearchActive = searchQuery.trim().length >= 2;

  const pinnedIds = useMemo(() => {
    return new Set(pinnedServers.map((s) => s.id));
  }, [pinnedServers]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-[2px] k-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-artist-title"
        onClick={(e) => e.stopPropagation()}
        className="k-sheet relative w-full sm:max-w-lg h-[88dvh] sm:h-auto sm:max-h-[80vh] bg-[var(--k-surface)] text-[var(--k-ink)] border border-[var(--k-line)] rounded-t-[28px] sm:rounded-[24px] overflow-hidden flex flex-col shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.6)]"
      >
        {/* grabber (phones) */}
        <div className="sm:hidden flex justify-center pt-2.5" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-[var(--k-track)]" />
        </div>

        {/* Header */}
        <div className="px-5 pt-3 sm:pt-5 pb-2 flex items-center justify-between">
          <h2 id="add-artist-title" className="text-[17px] font-semibold tracking-tight">
            Add artist
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="k-press k-icon-btn w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[var(--k-muted)] hover:text-[var(--k-ink)]"
            aria-label="Close"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Search */}
        <div className="px-5 pb-3">
          <div className="relative flex items-center">
            <Search className="w-[18px] h-[18px] absolute left-3.5 text-[var(--k-muted)] pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search for an artist"
              aria-label="Search for an artist"
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-[var(--k-hover)] border border-[var(--k-line)] text-[15px] sm:text-sm text-[var(--k-ink)] placeholder:text-[var(--k-muted)] focus:outline-none focus:border-[#FF5E2B]/70 [&::-webkit-search-cancel-button]:hidden"
              autoFocus
            />
            {isSearchingOnline ? (
              <Loader2 className="w-4 h-4 absolute right-3.5 text-[#FF5E2B] animate-spin" aria-hidden="true" />
            ) : searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-1 w-9 h-9 rounded-full flex items-center justify-center text-[var(--k-muted)]"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] custom-scrollbar border-t border-[var(--k-line)]">
          {hasOnlineResults ? (
            <ul className="py-2 space-y-0.5">
              {onlineArtists.map((item) => {
                const isPinned = pinnedIds.has(item.id);
                const subtitle = item.nb_fan
                  ? `${(item.nb_fan * 45).toLocaleString('en-US')} listeners`
                  : item.genre && item.genre !== 'Artis Terverifikasi' && item.genre !== 'Verified Artist'
                  ? item.genre
                  : 'Artist';

                const serverItem: PinnedServerItem = {
                  id: item.id,
                  name: item.name,
                  artist: item.artist,
                  albumTitle: 'Popular Hits',
                  year: item.year || 2024,
                  imageUrl: item.imageUrl,
                  type: 'artist',
                  description: item.description || subtitle,
                  categoryTag: item.genre || 'Artist',
                };

                return (
                  <li key={item.id}>
                    <button type="button" onClick={() => onSelectAndPin(serverItem)} className="k-lib-row">
                      <span className="w-12 h-12 rounded-full overflow-hidden bg-[#141418] flex-shrink-0 relative flex items-center justify-center">
                        <span className="text-[11px] font-semibold text-[var(--k-muted)] uppercase">
                          {item.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2) || '♪'}
                        </span>
                        {isValidImageUrl(item.imageUrl) && (
                          <img
                            src={item.imageUrl}
                            alt=""
                            loading="lazy"
                            className="w-full h-full object-cover absolute inset-0"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                            }}
                          />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] sm:text-sm font-semibold truncate">{item.name}</span>
                        <span className="block text-[13px] sm:text-xs text-[var(--k-muted)] truncate mt-0.5">{subtitle}</span>
                      </span>
                      <span
                        className={`h-8 px-3 rounded-full text-[12px] font-semibold flex items-center gap-1 flex-shrink-0 ${
                          isPinned ? 'bg-[var(--k-hover)] text-[var(--k-ink)]' : 'bg-[#FF5E2B] text-[#050507]'
                        }`}
                      >
                        {isPinned ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            Open
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
                            Save
                          </>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : isSearchActive ? (
            <div className="py-14 text-center text-[13px] text-[var(--k-muted)]">
              {isSearchingOnline ? 'Searching artists…' : 'No artists found. Try a different spelling.'}
            </div>
          ) : (
            <div className="py-14 px-6 text-center">
              <p className="text-[15px] font-semibold">Who do you want to save?</p>
              <p className="text-[13px] text-[var(--k-muted)] mt-1">Type at least 2 letters of an artist's name.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
