#!/usr/bin/env bash
# Captures every Kasatune demo screen (desktop 1440x900, mobile 390x844, @2x)
# with headless Chrome. Needs the dev server on http://localhost:5173.
set -u
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
OUT="C:/webtify/figma-export"
BASE="http://localhost:5173"
PROFILE="C:/Users/KAKANG~1/AppData/Local/Temp/claude/s/491683234555/scratchpad/chr-capture"

shot() { # name width height path
  local name="$1" w="$2" h="$3" path="$4"
  local sep='?'; [[ "$path" == *\?* ]] && sep='&'
  "$CH" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
    --window-size="$w,$h" --virtual-time-budget=9000 --user-data-dir="$PROFILE" \
    --screenshot="$OUT/$name.png" "$BASE$path${sep}demo=true" >/dev/null 2>&1
  echo "$name $(stat -c %s "$OUT/$name.png" 2>/dev/null || echo MISSING)"
}

D=(
  "d01-login|/login?theme=dark"
  "d02-signup|/signup?theme=dark"
  "d03-home|/?theme=dark"
  "d04-home-now-playing|/?panel=nowplaying&theme=dark"
  "d05-home-queue|/?panel=queue&theme=dark"
  "d06-explore|/explore?theme=dark"
  "d07-search-results|/explore?q=night&theme=dark"
  "d08-genre-filter|/explore?genre=Synthwave&theme=dark"
  "d09-artist|/artist/1?theme=dark"
  "d10-album|/album/1?theme=dark"
  "d11-playlist|/playlist/1?theme=dark"
  "d12-edit-playlist|/playlist/1?modal=edit-playlist&theme=dark"
  "d13-liked-songs|/favorites?theme=dark"
  "d14-your-playlists|/playlists?theme=dark"
  "d15-artists|/artists?theme=dark"
  "d16-add-artist|/artists?modal=add-artist&theme=dark"
  "d17-live-sync|/live?theme=dark"
  "d18-synced-lyrics|/lyrics?theme=dark"
  "d19-settings|/settings?theme=dark"
  "d20-home-light|/?theme=light"
  "d21-artist-light|/artist/1?theme=light"
)
M=(
  "m01-login|/login?theme=dark"
  "m02-home|/?theme=dark"
  "m03-explore|/explore?theme=dark"
  "m04-genre-filter|/explore?genre=Lo-fi&theme=dark"
  "m05-artist|/artist/1?theme=dark"
  "m06-playlist|/playlist/1?theme=dark"
  "m07-liked-songs|/favorites?theme=dark"
  "m08-live-sync|/live?theme=dark"
  "m09-settings|/settings?theme=dark"
  "m10-player|/?player=open&theme=dark"
  "m11-lyrics|/?player=lyrics&theme=dark"
  "m12-queue|/?player=queue&theme=dark"
  "m13-home-light|/?theme=light"
)
for e in "${D[@]}"; do shot "${e%%|*}" 1440 900 "${e#*|}"; done
for e in "${M[@]}"; do shot "${e%%|*}" 390 844 "${e#*|}"; done
"$CH" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=1440,900 \
  --virtual-time-budget=6000 --user-data-dir="$PROFILE" --screenshot="$OUT/k00-ui8-kit-hero.png" "$BASE/ui8-kit?theme=dark" >/dev/null 2>&1
echo done
