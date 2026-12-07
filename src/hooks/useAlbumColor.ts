/**
 * Custom Hook: useAlbumColor
 * Extracts dominant color and 5-color palette from album cover image using ColorThief.
 * Computes a faithful, deep, dark solid matte background color (`lyricsSurfaceBg`) using
 * perceptual relative luminance clamping so bright covers (yellow/pink/white) never look
 * washed-out or overly bright, while preserving the album's authentic hue with zero glow.
 */

import { useState, useEffect } from 'react';
import { getColor, getPalette, type Color } from 'colorthief';

export interface AlbumColors {
  dominantColor: [number, number, number];
  palette: Array<[number, number, number]>;
  hexDominant: string;
  rgbDominantStr: string;
  lyricsSurfaceBg: string;
  lyricsHeaderBg: string;
  ambientGradient: string;
  accentGlow: string;
  isLoading: boolean;
}

const DEFAULT_NEUTRAL_RGB: [number, number, number] = [22, 22, 26];

const DEFAULT_COLORS: AlbumColors = {
  dominantColor: DEFAULT_NEUTRAL_RGB,
  palette: [
    DEFAULT_NEUTRAL_RGB,
    [32, 32, 38],
    [44, 44, 52],
    [220, 220, 226],
    [18, 18, 22],
  ],
  hexDominant: '#16161A',
  rgbDominantStr: `rgb(${DEFAULT_NEUTRAL_RGB.join(', ')})`,
  lyricsSurfaceBg: '#141418',
  lyricsHeaderBg: '#101014',
  ambientGradient: 'linear-gradient(180deg, #141418 0%, #101014 100%)',
  accentGlow: '0 16px 40px -12px rgba(0, 0, 0, 0.45)',
  isLoading: false,
};

function formatRgbTuple(color: Color | [number, number, number]): [number, number, number] {
  if (Array.isArray(color)) {
    return [Math.round(color[0]), Math.round(color[1]), Math.round(color[2])];
  }
  if (typeof color.array === 'function') {
    return color.array();
  }
  const rgbObj = color.rgb();
  return [Math.round(rgbObj.r), Math.round(rgbObj.g), Math.round(rgbObj.b)];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((x) => {
        const hex = Math.max(0, Math.min(255, Math.round(x))).toString(16);
        return hex.length === 1 ? '0' + hex : hex;
      })
      .join('')
  );
}

function perceptualLuminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function saturationOf(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === 0) return 0;
  return (max - min) / max;
}

/**
 * Derive a faithful, deep solid dark surface color matched directly to the album cover:
 * - Picks the cover's most faithful color (avoiding pure white/black border pixels when a real color exists)
 * - Scales RGB proportionally by perceptual luminance (target Y ~ 22-28 / 255) so hue stays true to the cover
 *   without ever turning too bright or muddy khaki on yellow/light covers
 */
function buildFaithfulDarkAlbumColors(
  dominant: [number, number, number],
  palette: Array<[number, number, number]>
): { surface: string; header: string } {
  const candidates = [dominant, ...palette];
  let chosen = dominant;
  const domLum = perceptualLuminance(dominant[0], dominant[1], dominant[2]);
  const domSat = saturationOf(dominant[0], dominant[1], dominant[2]);

  // If dominant color is nearly white or grey border while album has an authentic color, pick the primary cover hue
  if ((domLum > 205 || domLum < 16 || domSat < 0.08) && candidates.length > 1) {
    let bestScore = -1;
    for (const c of candidates) {
      const lum = perceptualLuminance(c[0], c[1], c[2]);
      const sat = saturationOf(c[0], c[1], c[2]);
      if (lum >= 20 && lum <= 220 && sat >= 0.14) {
        const score = sat * 100 - Math.abs(lum - 110) * 0.25;
        if (score > bestScore) {
          bestScore = score;
          chosen = c;
        }
      }
    }
  }

  const [r, g, b] = chosen;
  const lum = perceptualLuminance(r, g, b);
  const sat = saturationOf(r, g, b);

  // Neutral dark base for true monochrome covers
  if (sat < 0.09 || lum < 8) {
    const shade = Math.max(18, Math.min(28, Math.round(lum * 0.14 + 17)));
    const headShade = Math.max(13, shade - 4);
    return {
      surface: rgbToHex(shade, shade, shade + 2),
      header: rgbToHex(headShade, headShade, headShade + 2),
    };
  }

  // Scale proportionally so perceptual luminance stays deep & solid (target Y ~ 26 / 255 -> rich dark cover hue)
  const targetLum = 26;
  const scale = targetLum / Math.max(lum, 1);
  // Blend slightly with deep obsidian (#121216) to keep edges grounded and solid
  const sr = Math.min(76, Math.round(r * scale * 0.88 + 18 * 0.12));
  const sg = Math.min(72, Math.round(g * scale * 0.88 + 18 * 0.12));
  const sb = Math.min(82, Math.round(b * scale * 0.88 + 22 * 0.12));

  const hr = Math.max(12, Math.round(sr * 0.78));
  const hg = Math.max(12, Math.round(sg * 0.78));
  const hb = Math.max(14, Math.round(sb * 0.78));

  return {
    surface: rgbToHex(sr, sg, sb),
    header: rgbToHex(hr, hg, hb),
  };
}

export function useAlbumColor(imageUrl: string | null | undefined): AlbumColors {
  const [colors, setColors] = useState<AlbumColors>(DEFAULT_COLORS);

  useEffect(() => {
    if (!imageUrl) {
      setColors(DEFAULT_COLORS);
      return;
    }

    let isCancelled = false;
    setColors((prev) => ({ ...prev, isLoading: true }));

    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.referrerPolicy = 'no-referrer';

    const handleSuccess = async () => {
      if (isCancelled) return;

      try {
        const domColorResult = await getColor(img);
        const paletteResult = await getPalette(img, { colorCount: 5 });

        if (isCancelled) return;

        const dominantRgb: [number, number, number] = domColorResult
          ? formatRgbTuple(domColorResult)
          : DEFAULT_NEUTRAL_RGB;

        const extractedPalette: Array<[number, number, number]> =
          paletteResult && paletteResult.length > 0
            ? paletteResult.map((c) => formatRgbTuple(c))
            : [dominantRgb, ...DEFAULT_COLORS.palette.slice(1)];

        const hex = rgbToHex(dominantRgb[0], dominantRgb[1], dominantRgb[2]);
        const rgbStr = `rgb(${dominantRgb[0]}, ${dominantRgb[1]}, ${dominantRgb[2]})`;
        const { surface, header } = buildFaithfulDarkAlbumColors(dominantRgb, extractedPalette);
        const ambientGrad = `linear-gradient(180deg, ${surface} 0%, ${header} 100%)`;
        const glow = `0 18px 44px -14px rgba(${dominantRgb[0]}, ${dominantRgb[1]}, ${dominantRgb[2]}, 0.34)`;

        setColors({
          dominantColor: dominantRgb,
          palette: extractedPalette,
          hexDominant: hex,
          rgbDominantStr: rgbStr,
          lyricsSurfaceBg: surface,
          lyricsHeaderBg: header,
          ambientGradient: ambientGrad,
          accentGlow: glow,
          isLoading: false,
        });
      } catch {
        if (!isCancelled) {
          setColors({
            ...DEFAULT_COLORS,
            isLoading: false,
          });
        }
      }
    };

    const handleError = () => {
      if (isCancelled) return;
      setColors({
        ...DEFAULT_COLORS,
        isLoading: false,
      });
    };

    img.onload = handleSuccess;
    img.onerror = handleError;
    img.src = imageUrl;

    return () => {
      isCancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [imageUrl]);

  return colors;
}
