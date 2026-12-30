/**
 * useAlbumColor: the deck colour of the current cover (ColorThief + utils/deckColor).
 * The previous colour stays until the new one is known.
 */

import { useState, useEffect } from 'react';
import { getColor, getPalette, type Color } from 'colorthief';
import { DEFAULT_DECK, deckTheme, type DeckTheme } from '../utils/deckColor';

const NEUTRAL: [number, number, number] = [22, 22, 26];

const toTuple = (color: Color | [number, number, number]): [number, number, number] => {
  if (Array.isArray(color)) return [color[0], color[1], color[2]];
  const { r, g, b } = color.rgb();
  return [Math.round(r), Math.round(g), Math.round(b)];
};

export function useAlbumColor(imageUrl: string | null | undefined): DeckTheme {
  const [theme, setTheme] = useState<DeckTheme>(DEFAULT_DECK);

  useEffect(() => {
    if (!imageUrl) {
      setTheme(DEFAULT_DECK);
      return;
    }
    let isCancelled = false;
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = async () => {
      try {
        const dominant = await getColor(img);
        const palette = await getPalette(img, { colorCount: 6 });
        if (isCancelled) return;
        setTheme(deckTheme(dominant ? toTuple(dominant) : NEUTRAL, (palette || []).map(toTuple)));
      } catch {
        if (!isCancelled) setTheme(DEFAULT_DECK);
      }
    };
    img.onerror = () => {
      if (!isCancelled) setTheme(DEFAULT_DECK);
    };
    img.src = imageUrl;
    return () => {
      isCancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [imageUrl]);

  return theme;
}
