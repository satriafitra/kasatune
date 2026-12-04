# Kasatune DESIGN.md

## Identity & Direction
- **Product**: Kasatune Music Streaming & Live Sync Web App
- **Design Read**: Editorial Dark Minimalist unified canvas (`#050507` to `#0A0A0D`) with organic SVG-grain-textured ambient orange radial lighting (`#FF6B35` / `#FF7A30`), refined floating glass surfaces (`rgba(15, 15, 18, 0.55)` with `blur(20px)` and `1px solid rgba(255, 255, 255, 0.06)`), typographic hierarchy, and slide-over Now Playing / Lyrics focus mode.
- **Dials**: `ENERGY 2 / RHYTHM 2 / MOTION 2`

## Color Palette (Strict & Capped)
- **Canvas**: `#050507` deep obsidian fading naturally to `#0A0A0D`
- **Floating Glass Surfaces**: `rgba(15, 15, 18, 0.55)` + `backdrop-filter: blur(20px)` + `1px solid rgba(255, 255, 255, 0.06)` (strictly for Top Bar, Floating Player Pill, Slide-Over Drawer, Auth Form, Modals)
- **Text Hierarchy**:
  - Primary Headings & Track Titles: `#FAFAFA`
  - Metadata, Artists & Subtitles: `#8E8E93`
- **Single Accent + Textured Ambient Glow**: `#FF6B35` / `#FF7A30` warm orange layered underneath a subtle 4% SVG film-grain noise overlay (`.kasatune-grain`) so ambient glows feel tactile and organic.

## Architectural Rules
- Zero rigid 3-column boxed grid: single unified borderless canvas with generous whitespace.
- Minimal navigation in Floating Top Bar using crisp typography without decorative nav icons.
- Dominant square/portrait rounded artwork on Home with zero stacked icon clutter over images.
- Slide-over glass drawer for Now Playing / Queue + expandable focus view for synced lyrics (zero redundant `Auto` button).
