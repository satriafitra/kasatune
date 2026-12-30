/**
 * /ui8-kit: the Kasatune design system, shown with the real tokens and the real
 * components, so this page can never drift away from the app. Demo data only.
 */
import React, { useMemo, useState } from 'react';
import { Pause, Play, Plus, Search, Shuffle } from 'lucide-react';
import type { KasatuneTheme } from './SettingsPage';
import { DEMO_ALBUMS, DEMO_ARTISTS, DEMO_PLAYLISTS, DEMO_TRACKS } from '../demo/demoData';
import { useAlbumColor } from '../hooks/useAlbumColor';
import { displayClock } from '../utils/clock';
import { parseLrc } from '../utils/lrcParser';
import { FavoritesCover, PlaylistCover } from './Covers';
import { Deck, type DeckMode, type DeckPlayer } from './Deck';
import { Button, ConfirmDialog, StateMessage, Toaster, toast, type ConfirmRequest } from './Feedback';
import { KasatuneMark } from './KasatuneLogo';
import { TrackRow, TrackRowSkeleton } from './TrackRow';
import { Art, ArtistDisc, Fan, Sleeve } from './ui/Art';
import { Display, EmptySleeve, Page, Section, SleeveItem, Tabs } from './ui/Layout';
import { SlideSection } from './ui/SlideSection';

const COLORS: Array<{ name: string; token: string; use: string }> = [
  { name: 'Canvas', token: '--k-canvas', use: 'The page' },
  { name: 'Surface', token: '--k-surface', use: 'Panels, dialogs' },
  { name: 'Raised', token: '--k-raised', use: 'Menus, empty sleeves' },
  { name: 'Board', token: '--k-board', use: 'The shelf under sleeves' },
  { name: 'Ink', token: '--k-ink', use: 'Titles and body text' },
  { name: 'Muted', token: '--k-muted', use: 'Secondary text' },
  { name: 'Accent', token: '--k-accent', use: 'Fills: play, primary button' },
  { name: 'Accent text', token: '--k-accent-text', use: 'The song that plays, labels' },
  { name: 'Danger', token: '--k-danger', use: 'Errors and deleting' },
];

const RULES: Array<{ title: string; text: string; art: React.ReactNode }> = [
  { title: 'Silent is square, playing is round', text: 'A cover becomes a turning record while its song plays, everywhere it appears.', art: <span className="flex gap-3"><Art src={DEMO_TRACKS[0].coverUrl} size={96} className="w-20 h-20" /><Art src={DEMO_TRACKS[0].coverUrl} size={96} active playing className="w-20 h-20" /></span> },
  { title: 'Albums are sleeves', text: 'The record slides out on hover, and stays half out while it plays.', art: <span className="block w-28"><Sleeve image={DEMO_ALBUMS[1].coverUrl} out /></span> },
  { title: 'Mixes are a fan of covers', text: 'Three covers from the mix, spread a little further on hover.', art: <span className="mix block w-32"><Fan covers={[4, 6, 8].map((i) => DEMO_ALBUMS[i].coverUrl)} /></span> },
];

const SCREENS: Array<{ group: string; items: Array<{ name: string; path: string; img: string }> }> = [
  {
    group: 'Onboarding',
    items: [
      { name: 'Log in', path: '/login', img: DEMO_ARTISTS[0].banner },
      { name: 'Sign up', path: '/signup', img: DEMO_ARTISTS[2].banner },
    ],
  },
  {
    group: 'Listen',
    items: [
      { name: 'Home', path: '/', img: DEMO_ALBUMS[0].coverUrl },
      { name: 'Home, record in the deck', path: '/?panel=nowplaying', img: DEMO_ALBUMS[4].coverUrl },
      { name: 'Home, queue in the deck', path: '/?panel=queue', img: DEMO_ALBUMS[6].coverUrl },
      { name: 'Explore', path: '/explore', img: DEMO_ALBUMS[7].coverUrl },
      { name: 'Search results', path: '/explore?q=night', img: DEMO_ALBUMS[8].coverUrl },
      { name: 'Genre filter', path: '/explore?genre=Synthwave', img: DEMO_ALBUMS[6].coverUrl },
      { name: 'Synced lyrics', path: '/lyrics', img: DEMO_ALBUMS[2].coverUrl },
      { name: 'Live Sync', path: '/live', img: DEMO_ALBUMS[5].coverUrl },
    ],
  },
  {
    group: 'Browse',
    items: [
      { name: 'Artist', path: '/artist/1', img: DEMO_ARTISTS[0].portrait },
      { name: 'Album', path: '/album/1', img: DEMO_ALBUMS[0].coverUrl },
      { name: 'Playlist', path: '/playlist/1', img: DEMO_PLAYLISTS[0].coverUrl || DEMO_ALBUMS[6].coverUrl },
      { name: 'Edit playlist', path: '/playlist/1?modal=edit-playlist', img: DEMO_ALBUMS[9].coverUrl },
    ],
  },
  {
    group: 'Library',
    items: [
      { name: 'Liked Songs', path: '/favorites', img: DEMO_ALBUMS[3].coverUrl },
      { name: 'Your playlists', path: '/playlists', img: DEMO_ALBUMS[10].coverUrl },
      { name: 'Artists', path: '/artists', img: DEMO_ARTISTS[3].portrait },
      { name: 'Add artist', path: '/artists?modal=add-artist', img: DEMO_ARTISTS[5].portrait },
      { name: 'Settings & profile', path: '/settings', img: DEMO_ALBUMS[11].coverUrl },
    ],
  },
  {
    group: 'Phone (390 × 844)',
    items: [
      { name: 'Player', path: '/?player=open', img: DEMO_ALBUMS[1].coverUrl },
      { name: 'Player, lyrics', path: '/?player=lyrics', img: DEMO_ALBUMS[2].coverUrl },
      { name: 'Player, queue', path: '/?player=queue', img: DEMO_ALBUMS[5].coverUrl },
    ],
  },
];


const noop = () => {};

export const Ui8KitPage: React.FC<{ theme: KasatuneTheme; onChangeTheme: (t: KasatuneTheme) => void }> = ({ theme, onChangeTheme }) => {
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [liked, setLiked] = useState<string[]>([DEMO_TRACKS[1].id]);
  const [mode, setMode] = useState<DeckMode>('record');
  const [volume, setVolume] = useState(0.7);
  const [isShuffle, setIsShuffle] = useState(false);
  const [isRepeat, setIsRepeat] = useState(false);
  const [tab, setTab] = useState('id');
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const songs = DEMO_TRACKS.slice(0, 6);
  const track = songs[index];
  const deckTheme = useAlbumColor(track.coverUrl);
  const durationSec = (track.durationMs || 0) / 1000;
  const go = (i: number) => {
    setIndex((i + songs.length) % songs.length);
    displayClock.set(0);
  };
  const toggleLike = (id: string) => setLiked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const lyrics = useMemo(
    () => ({ lines: parseLrc(track.syncedLyrics || ''), plain: null, status: 'ready' as const, instrumental: false, approximate: false }),
    [track]
  );

  const player: DeckPlayer = {
    track,
    theme: deckTheme,
    durationSec,
    isPlaying,
    isBuffering: false,
    isShuffle,
    isRepeat,
    isLiked: liked.includes(track.id),
    volume,
    next: songs.map((t, i) => ({ track: t, play: () => go(i) })).filter((_, i) => i !== index),
    onTogglePlay: () => setIsPlaying((p) => !p),
    onNext: () => go(index + 1),
    onPrev: () => go(index - 1),
    onToggleShuffle: () => setIsShuffle((v) => !v),
    onToggleRepeat: () => setIsRepeat((v) => !v),
    onToggleLike: () => toggleLike(track.id),
    onVolume: setVolume,
    onSeek: (sec) => displayClock.set(sec * 1000),
    onOpenArtist: noop,
  };

  return (
    <div className="app">
      <div className="app-main">
        <main className="app-view">
          <Page label="Kasatune design system">
            <header className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <KasatuneMark className="h-9 w-auto" />
                <div className="flex items-center gap-4">
                  <Tabs
                    label="Theme"
                    items={[
                      { id: 'dark', label: 'Dark' },
                      { id: 'light', label: 'Light' },
                    ]}
                    value={theme}
                    onChange={(t) => onChangeTheme(t as KasatuneTheme)}
                  />
                  <a href="/" className="btn btn-primary k-press">
                    Open demo
                  </a>
                </div>
              </div>
              <Display>The turntable</Display>
              <p className="text-lg leading-snug max-w-[52ch] text-muted">
                Kasatune is a deck you keep next to you, and a wall of records to choose from. The deck takes its colour from the cover; the rest of the room stays quiet.
              </p>
            </header>

            <Section title="Colour" note="Black and orange. Any other colour comes from the music.">
              <ul className="grid gap-x-6 gap-y-8 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
                {COLORS.map((c) => (
                  <li key={c.token}>
                    <span className="block h-20 rounded-[3px] shadow-[inset_0_0_0_1px_var(--k-line)]" style={{ background: `var(${c.token})` }} />
                    <p className="mt-3 font-semibold">{c.name}</p>
                    <p className="t-note">{c.use}</p>
                    <code className="t-note">{c.token}</code>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Type" note="Archivo, one variable family. What matters gets wider, not only bigger.">
              <div className="space-y-7">
                <Display as="h2">Widest</Display>
                <p className="t-title">Section title, wide and heavy</p>
                <p className="text-[0.9375rem] max-w-[60ch]">Body text at normal width. Song titles are bold at the same size, artist names are muted.</p>
                <p className="t-note">Notes and captions, 13px</p>
              </div>
            </Section>

            <Section title="Artwork">
              <ul className="grid gap-10 sm:grid-cols-3">
                {RULES.map((r) => (
                  <li key={r.title}>
                    <div className="h-32 flex items-center">{r.art}</div>
                    <p className="mt-4 font-semibold">{r.title}</p>
                    <p className="t-note mt-1 max-w-[34ch]">{r.text}</p>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="The deck" note="The player: record, lyrics and queue in one place. Drag the arm to move through the song.">
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {(['record', 'lyrics', 'queue'] as const).map((m, n) => (
                  <div key={m} className={`h-[720px] rounded-[10px] overflow-hidden ${n > 0 ? 'hidden md:flex' : 'flex'} ${n === 2 ? 'md:hidden xl:flex' : ''}`}>
                    <Deck
                      player={player}
                      mode={n === 0 ? mode : m}
                      onMode={setMode}
                      style={{ width: '100%' }}
                      lyrics={{ songId: track.id, state: lyrics, onRetry: noop, onSeekMs: (ms) => displayClock.set(ms) }}
                      queue={{
                        manualQueue: [],
                        upcomingTracks: songs.filter((_, i) => i !== index),
                        upcomingLabel: 'Next up',
                        isTrackCached: () => false,
                        onPlayQueued: noop,
                        onRemove: noop,
                        onMove: noop,
                        onClear: noop,
                        onPlayUpcoming: (t) => go(songs.findIndex((s) => s.id === t.id)),
                      }}
                    />
                  </div>
                ))}
              </div>
            </Section>

            <SlideSection title="Shelf" note="Sleeves stand on a board, their labels hang under it.">
              <SleeveItem title="Liked Songs" note="10 songs" art={<FavoritesCover />} onClick={noop} />
              {DEMO_ALBUMS.slice(0, 5).map((a, i) => (
                <SleeveItem key={a.collectionId} title={a.title} note={a.artist} image={a.coverUrl} out={i === 1} onClick={noop} />
              ))}
              <SleeveItem title={DEMO_PLAYLISTS[0].name} note="Playlist" art={<PlaylistCover playlist={DEMO_PLAYLISTS[0]} ignoreCustom />} onClick={noop} />
              <EmptySleeve title="Create playlist" icon={<Plus className="w-7 h-7" aria-hidden="true" />} onClick={noop} />
            </SlideSection>

            <SlideSection kind="artists" title="Artists">
              {DEMO_ARTISTS.map((a) => (
                <ArtistDisc key={a.id} imageUrl={a.portrait} name={a.name} onClick={noop} />
              ))}
            </SlideSection>

            <Section title="Songs">
              <ol>
                {songs.map((t, i) => (
                  <TrackRow
                    key={t.id}
                    track={t}
                    index={i}
                    isActive={i === index}
                    isPlaying={isPlaying}
                    isLiked={liked.includes(t.id)}
                    onPlay={() => (i === index ? setIsPlaying((p) => !p) : go(i))}
                    onToggleLike={() => toggleLike(t.id)}
                    showAlbum
                  />
                ))}
                <TrackRowSkeleton count={2} />
              </ol>
            </Section>

            <Section title="Controls">
              <div className="space-y-8">
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" className="play-btn k-press" aria-label="Play or pause" onClick={() => setIsPlaying((p) => !p)}>
                    {isPlaying ? <Pause className="w-6 h-6 fill-current" aria-hidden="true" /> : <Play className="w-6 h-6 fill-current translate-x-[1px]" aria-hidden="true" />}
                  </button>
                  <Button tone="primary">Primary</Button>
                  <Button>Neutral</Button>
                  <Button tone="danger">Delete</Button>
                  <Button disabled>Disabled</Button>
                  <button type="button" className="icon-btn k-press" aria-label="Shuffle" aria-pressed={isShuffle} onClick={() => setIsShuffle((v) => !v)}>
                    <Shuffle className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>
                <Tabs
                  label="Example tabs"
                  value={tab}
                  onChange={setTab}
                  items={[
                    { id: 'id', label: 'Indonesia' },
                    { id: 'global', label: 'Global', count: 25 },
                    { id: 'pop', label: 'Pop' },
                  ]}
                />
                <label className="quick-search relative block max-w-[360px]">
                  <span className="sr-only">Example field</span>
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" aria-hidden="true" />
                  <input className="field !pl-11" placeholder="Find a song" />
                </label>
              </div>
            </Section>

            <Section title="Messages">
              <div className="grid gap-10 sm:grid-cols-2">
                <StateMessage className="" title="No liked songs yet" message="Tap the heart on any song to save it here." />
                <StateMessage className="" error title="Couldn’t load this chart" message="Check your connection, then try again." action={{ label: 'Try again', onClick: noop }} />
              </div>
              <div className="flex flex-wrap gap-3 mt-8">
                <Button onClick={() => toast('Added to your playlist')}>Show a toast</Button>
                <Button onClick={() => setConfirm({ title: 'Delete “Night drive”?', message: 'The playlist will be gone for good.', confirmLabel: 'Delete', danger: true, onConfirm: noop })}>Show a dialog</Button>
              </div>
            </Section>

            <Section title="Screens" note="Every screen has its own link.">
              <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
                {SCREENS.map((g) => (
                  <div key={g.group}>
                    <h3 className="font-semibold mb-2">{g.group}</h3>
                    <ul>
                      {g.items.map((s) => (
                        <li key={s.path}>
                          <a href={s.path} className="flex items-center gap-3 py-1.5 group">
                            <img src={s.img} alt="" loading="lazy" className="w-10 h-10 rounded-[3px] object-cover" />
                            <span className="min-w-0">
                              <span className="block font-medium group-hover:text-accent-text">{s.name}</span>
                              <span className="t-note block truncate">{s.path}</span>
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Section>
          </Page>
        </main>
      </div>
      <Toaster />
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
};
