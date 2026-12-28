/** "3:07"; an en dash when the length is unknown (never an invented value). */
export function formatDuration(ms: number | undefined | null): string {
  if (!ms || ms <= 0) return '–';
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Ask the image CDN for the size that is shown instead of the 600-1000px original. */
export function sizedImage(url: string | undefined | null, px: number): string | undefined {
  if (!url) return undefined; // no src at all: an empty one would load the page again
  const size = px <= 80 ? 120 : px <= 160 ? 250 : px <= 260 ? 400 : 600;
  if (url.includes('mzstatic.com')) return url.replace(/\/\d+x\d+(bb)?\.(jpg|png|webp)$/i, `/${size}x${size}bb.jpg`);
  if (url.includes('dzcdn.net')) return url.replace(/\/\d+x\d+-/, `/${size}x${size}-`);
  return url;
}
