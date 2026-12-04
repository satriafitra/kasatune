# Kasatune DESIGN.md

## Identity & Direction
- **Product**: Kasatune Music Streaming & Live Sync Web App
- **Design Read**: Kasatune music streaming workspace for listeners, built in an obsidian-black editorial style with warm amber light blooms ("bercak cahaya oranye") and a single floating glassmorphic waveform player dock.
- **Dials**: `ENERGY 2 / RHYTHM 2 / MOTION 2`

## Color Palette (Capped & Purposeful, R-01 / R-29)
- **Base Canvas (Neutral Dark)**: `#060607` (deep obsidian black so cover photography and amber blooms read cleanly without muddy grey haze)
- **Solid Workspace Surfaces**: `#0D0D0F` (Sidebar) & `#111114` (Main Stage / Solid Cards) with `1px solid rgba(255, 255, 255, 0.08)` borders
- **Typography Ink**:
  - Primary Text: `#F5EBDD` (warm parchment cream, contrast > 15:1 on `#111114`)
  - Secondary Muted: `#A69B8F` (contrast ~ 6.7:1 on `#111114`, WCAG AA PASS)
  - Quiet Metadata: `#847A70` (contrast ~ 4.6:1 on `#111114`, WCAG AA PASS)
- **Primary Accent (1 deliberate accent)**: `#CE7F20` (Burnt Amber Orange), hover `#E08E2B`
- **Ambient Light Blooms ("bercak cahaya", R-13 capped at 1-2 focal zones)**: Warm radial `#D96B1A` -> `#7A240B` -> transparent corner blooms behind the main Hero/Home header and Auth editorial backdrop.
- **Semantic Status**: `#607938` (Sage Olive for active Live Sync / Audio Cache ready state)

## Glassmorphism & Motion Rules (R-10, R-19, R-39)
- **Glassmorphism Dose Cap (R-10)**: `backdrop-filter: blur(22px) saturate(155%)` is reserved strictly for:
  1. The floating bottom waveform `PlayerBar` capsule (`#1A1816 / 0.78`)
  2. The focused Login glass card / Mobile Now Playing overlay
  Sidebar, feed cards, and tracklist rows remain solid obsidian so foreground glass maintains true hierarchy.
- **Hover Image Motion (MOTION 2)**: Cards use subtle border warmth and inside-frame artwork zoom (`scale(1.06)` inside `overflow-hidden`) on hover to preview playable media; disabled automatically under `prefers-reduced-motion: reduce`.
- **Rhythm (R-05, R-14)**:
  1. Hero Listening Time & Greeting Banner with corner orange light bloom
  2. Top 3 Editorial Portrait Rank Cards (`1`, `2`, `3` large typographic index + portrait cover fade)
  3. Horizontal Quick Recommendations Grid (compact 11x11 thumbnails + queue trigger)
  4. Numbered Top Songs Real-Time Chart Table
