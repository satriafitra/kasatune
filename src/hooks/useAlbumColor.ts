/**
 * Custom Hook: useAlbumColor
 * Extracts dominant color and 5-color palette from album cover image using ColorThief.
 * Computes dynamic ambient background radial-gradients and glowing accent shadows.
 */

import { useState, useEffect } from 'react';
import { getColor, getPalette, type Color } from 'colorthief';

export interface AlbumColors {
  dominantColor: [number, number, number];
  palette: Array<[number, number, number]>;
  hexDominant: string;
  rgbDominantStr: string;
  ambientGradient: string;
  accentGlow: string;
  isLoading: boolean;
}

const DEFAULT_AMBER_RGB: [number, number, number] = [206, 127, 32];

const DEFAULT_COLORS: AlbumColors = {
  dominantColor: DEFAULT_AMBER_RGB,
  palette: [
    DEFAULT_AMBER_RGB,
    [168, 74, 24],
    [96, 121, 56],
    [245, 235, 221],
    [83, 52, 26],
  ],
  hexDominant: '#CE7F20',
  rgbDominantStr: `rgb(${DEFAULT_AMBER_RGB.join(', ')})`,
  ambientGradient: `radial-gradient(ellipse 75% 65% at 88% 12%, rgba(206, 127, 32, 0.28) 0%, rgba(110, 42, 14, 0.14) 48%, #111114 88%)`,
  accentGlow: `0 18px 46px -14px rgba(206, 127, 32, 0.42)`,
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
  return '#' + [r, g, b].map((x) => {
    const hex = Math.max(0, Math.min(255, x)).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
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
          : DEFAULT_AMBER_RGB;

        const extractedPalette: Array<[number, number, number]> =
          paletteResult && paletteResult.length > 0
            ? paletteResult.map((c) => formatRgbTuple(c))
            : [dominantRgb, ...DEFAULT_COLORS.palette.slice(1)];

        const hex = rgbToHex(dominantRgb[0], dominantRgb[1], dominantRgb[2]);
        const rgbStr = `rgb(${dominantRgb[0]}, ${dominantRgb[1]}, ${dominantRgb[2]})`;
        const ambientGrad = `radial-gradient(ellipse 72% 62% at 86% 14%, rgba(${dominantRgb[0]}, ${dominantRgb[1]}, ${dominantRgb[2]}, 0.30) 0%, rgba(17, 17, 20, 0.92) 64%, #111114 100%)`;
        const glow = `0 18px 48px -12px rgba(${dominantRgb[0]}, ${dominantRgb[1]}, ${dominantRgb[2]}, 0.44)`;

        setColors({
          dominantColor: dominantRgb,
          palette: extractedPalette,
          hexDominant: hex,
          rgbDominantStr: rgbStr,
          ambientGradient: ambientGrad,
          accentGlow: glow,
          isLoading: false,
        });
      } catch {
        // In case canvas is tainted or colorthief error, fallback gracefully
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
