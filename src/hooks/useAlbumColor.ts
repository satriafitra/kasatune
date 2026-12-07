/**
 * Custom Hook: useAlbumColor
 * Extracts dominant color and 5-color palette from album cover image using ColorThief.
 * Computes a clean, flat, neutral matte background color (`lyricsSurfaceBg`) matched to the album artwork
 * with zero artificial glow spotlights, while maintaining crisp contrast for white lyrics text.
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

const DEFAULT_NEUTRAL_RGB: [number, number, number] = [26, 26, 31];

const DEFAULT_COLORS: AlbumColors = {
  dominantColor: DEFAULT_NEUTRAL_RGB,
  palette: [
    DEFAULT_NEUTRAL_RGB,
    [36, 36, 42],
    [48, 48, 56],
    [220, 220, 226],
    [20, 20, 24],
  ],
  hexDominant: '#1A1A1F',
  rgbDominantStr: `rgb(${DEFAULT_NEUTRAL_RGB.join(', ')})`,
  lyricsSurfaceBg: '#17171C',
  lyricsHeaderBg: '#131317',
  ambientGradient: 'linear-gradient(180deg, #17171C 0%, #131317 100%)',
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

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return [h * 360, s * 100, l * 100];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) {
    [r, g, b] = [c, x, 0];
  } else if (h < 120) {
    [r, g, b] = [x, c, 0];
  } else if (h < 180) {
    [r, g, b] = [0, c, x];
  } else if (h < 240) {
    [r, g, b] = [0, x, c];
  } else if (h < 300) {
    [r, g, b] = [x, 0, c];
  } else {
    [r, g, b] = [c, 0, x];
  }

  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

/**
 * Derive a refined, flat matte neutral album surface color for the lyrics card:
 * - Preserves the album artwork's hue (monochrome stays sleek charcoal; colorful stays muted & deep)
 * - Caps saturation and clamps lightness (14%-23%) so white lyrics always remain sharp & glare-free
 */
function buildNeutralAlbumLyricsColors(
  dominant: [number, number, number],
  palette: Array<[number, number, number]>
): { surface: string; header: string } {
  const candidates = [dominant, ...palette];
  let chosen = dominant;
  let [bestH, bestS, bestL] = rgbToHsl(dominant[0], dominant[1], dominant[2]);

  // If the primary dominant sample is almost pure white or near-black, inspect palette for an authentic tint
  if (bestL > 84 || bestL < 8) {
    for (const c of candidates) {
      const [h, s, l] = rgbToHsl(c[0], c[1], c[2]);
      if (l >= 14 && l <= 78 && s >= 12) {
        chosen = c;
        [bestH, bestS, bestL] = [h, s, l];
        break;
      }
    }
  }

  const [h, s, l] = rgbToHsl(chosen[0], chosen[1], chosen[2]);
  // Monochrome covers stay true neutral charcoal; colored covers get a refined muted matte album tint
  const isMonochrome = s < 10;
  const matteSat = isMonochrome ? Math.min(s, 5) : Math.min(Math.max(s * 0.52, 16), 38);
  const matteLight = isMonochrome
    ? Math.max(11, Math.min(18, l * 0.25 + 10))
    : Math.max(15, Math.min(23, l * 0.26 + 11));

  const surfaceRgb = hslToRgb(h, matteSat, matteLight);
  const headerRgb = hslToRgb(h, matteSat * 0.9, Math.max(10, matteLight - 3.5));

  return {
    surface: rgbToHex(surfaceRgb[0], surfaceRgb[1], surfaceRgb[2]),
    header: rgbToHex(headerRgb[0], headerRgb[1], headerRgb[2]),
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
        const { surface, header } = buildNeutralAlbumLyricsColors(dominantRgb, extractedPalette);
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
