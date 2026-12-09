# Kasatune — UI8 kit routes

Figma file: https://www.figma.com/design/DHIhnqnApIlvdWU9qekm2X

Every route below opens in demo mode with no login: append `?demo=true`, or start from `/showcase`.
Add `&theme=light` or `&theme=dark` to force a theme (it isn't saved).
`?demo=false` exits demo mode.

## html.to.design

1. Deploy first: the plugin fetches the URL from its own servers, so `localhost` won't work.
2. In Figma, run **html.to.design**, then **URL**.
   - Viewport: **1440** for desktop, **390** for mobile.
   - Turn on *Include styles*.
3. Paste one URL from the tables below. Swap `theme=dark` for `theme=light` when you need the light version.

| Screen | Path |
|---|---|
| UI8 kit (tokens + components) | `/ui8-kit` |
| Login | `/login?demo=true&theme=dark` |
| Sign up | `/signup?demo=true&theme=dark` |
| Home | `/?demo=true&theme=dark` |
| Home · Now Playing panel | `/?panel=nowplaying&demo=true&theme=dark` |
| Home · Queue panel | `/?panel=queue&demo=true&theme=dark` |
| Explore | `/explore?demo=true&theme=dark` |
| Search results | `/explore?q=night&demo=true&theme=dark` |
| Explore · genre filter | `/explore?genre=Synthwave&demo=true&theme=dark` |
| Artist + discography | `/artist/1?demo=true&theme=dark` |
| Album | `/album/1?demo=true&theme=dark` |
| Playlist | `/playlist/1?demo=true&theme=dark` |
| Playlist · Edit modal | `/playlist/1?modal=edit-playlist&demo=true&theme=dark` |
| Liked Songs | `/favorites?demo=true&theme=dark` |
| Your Playlists | `/playlists?demo=true&theme=dark` |
| Artists | `/artists?demo=true&theme=dark` |
| Artists · Add artist modal | `/artists?modal=add-artist&demo=true&theme=dark` |
| Live Sync | `/live?demo=true&theme=dark` |
| Synced lyrics (full screen) | `/lyrics?demo=true&theme=dark` |
| Settings / Profile | `/settings?demo=true&theme=dark` · `/profile?demo=true&theme=dark` |

Mobile-only states (viewport 390):

| Screen | Path |
|---|---|
| Full player | `/?player=open&demo=true&theme=dark` |
| Player · Lyrics | `/?player=lyrics&demo=true&theme=dark` |
| Player · Queue | `/?player=queue&demo=true&theme=dark` |

## Recapturing the PNGs

These scripts need the dev server running (`npm run dev`, port 5173):

- `bash figma-export/capture.sh` captures desktop at 1440×900 @2x.
- `node figma-export/capture-cdp.mjs` captures mobile at 390×844 @2x, using Chrome DevTools device emulation.
