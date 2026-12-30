# Kasatune design

Direction: **the turntable** ("Meja Putar"). Kasatune is a deck you keep next to you
and a wall of records to choose from. It comes from the logo: a black wave and one orange dot.

Live reference with the real components: `/ui8-kit`. Tokens: `src/styles/tokens.css`.
Component styles: `src/styles/app.css`. Shared pieces: `src/components/ui/`.

## Layout
- **Deck** (left, permanent): record, lyrics or queue in one panel. It is the player; there is no
  bottom bar, no left menu and no right drawer. It folds into a **spine**.
- Navigation is four words on top: Home, Explore, Collection, Live Sync.
- Tablet: spine, the deck slides over the page. Phone: a **lip** at the bottom with the record
  peeking out and the same four words; it opens into the full deck.
- Pages size themselves with container queries (`cqw`, `@container page`), because the deck
  changes their width. Do not use viewport breakpoints inside a page.

## Rules
1. **Silent is square, playing is round.** A cover turns into a spinning record while it plays (`Art`).
2. Albums and playlists are **sleeves** over a bar (`SleeveItem`), artists are the label of a record
   (`ArtistDisc`), mixes are a **fan** of three covers (`Fan`), full collections are **spines**.
3. **Active means wider**, plus the orange dot from the logo (`Tabs`, `NavWords`). No pills, no underlines.
4. Dark mode is **black and orange**. Any other colour comes from the album cover, and only in the deck
   and on the lyrics page (`utils/deckColor.ts` keeps the text on it at 7:1).
5. Orange `--k-accent` is for fills with black text. Orange text uses `--k-accent-text`.
6. Corners: sleeves 3px, rows 6px, panels 10px, controls and records round.
7. A row that runs off to the side is a `SlideSection`: arrows beside the title, and a draggable bar 12px
   under the covers that ends where the text ends, never at the edge of the page.
8. One family, Archivo. Big titles are wide and heavy; `Display` shrinks to fit the longest word.

## Motion
- The record speeds up and slows down with play and pause; the arm shows and sets the position.
- New song: the old record leaves, the new one comes in, the deck colour spreads as a circle.
- Hover: the record slides out of its sleeve, a spine opens, a genre picture turns round.
- Pages rise once when they open. With `prefers-reduced-motion` everything appears at once.
- Lyrics: only the line being sung is sharp. The others are dimmed and slightly blurred until you scroll by hand.

## Log in / sign up
Keeps its own look. `html.kt` switches the tokens above on for every other screen (`App.tsx`);
`src/index.css` holds only the base rules and the auth page.
