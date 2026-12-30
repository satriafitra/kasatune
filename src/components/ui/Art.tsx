/**
 * Artwork. One rule for the whole app:
 *   Art       a song: square when silent, a turning record while it plays
 *   Sleeve    an album or playlist: the record slides out on hover and while it plays
 *   Fan       a mix: three covers
 *   ArtistDisc  an artist is the label of a record
 */
import React from 'react';
import { isValidImageUrl } from '../../api/liveSearch';
import { sizedImage } from '../../utils/format';

export const hideBrokenImage = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.style.display = 'none';
};

export const Art: React.FC<{ src?: string; size?: number; active?: boolean; playing?: boolean; className?: string }> = ({
  src,
  size = 48,
  active = false,
  playing = false,
  className = '',
}) => (
  <span className={`art ${className}`} data-active={active} data-playing={active && playing}>
    {src && <img src={sizedImage(src, size)} alt="" loading="lazy" draggable={false} onError={hideBrokenImage} />}
  </span>
);

export const Vinyl: React.FC<{ label?: string; children?: React.ReactNode; className?: string }> = ({ label, children, className = '' }) => (
  <span className={`vinyl ${className}`} aria-hidden="true">
    {label ? <img src={sizedImage(label, 160)} alt="" loading="lazy" draggable={false} onError={hideBrokenImage} /> : children}
  </span>
);

export const Sleeve: React.FC<{
  image?: string;
  /** Own artwork (playlist collage, liked songs) instead of an image. */
  art?: React.ReactNode;
  size?: number;
  /** Picture on the record when it is not the cover itself. */
  label?: string;
  out?: boolean;
  /** The song of this sleeve is sounding. */
  turning?: boolean;
  className?: string;
}> = ({ image, art, label = image, size = 260, out = false, turning = false, className = '' }) => (
  <span className={`sleeve ${className}`} data-out={out}>
    <Vinyl label={label} className={turning ? 'is-turning' : ''}>{!label && <span className="vinyl-label" style={{ background: 'var(--k-accent)' }} />}</Vinyl>
    <span className="sleeve-art">{art || (image && <img src={sizedImage(image, size)} alt="" loading="lazy" draggable={false} onError={hideBrokenImage} />)}</span>
  </span>
);

export const Fan: React.FC<{ covers: string[] }> = ({ covers }) => (
  <span className="fan" aria-hidden="true">
    {[1, 2, 0].map((i) => (
      <span key={i}>{covers[i % covers.length] && <img src={sizedImage(covers[i % covers.length], 160)} alt="" loading="lazy" draggable={false} onError={hideBrokenImage} />}</span>
    ))}
  </span>
);

export const ArtistDisc: React.FC<{ imageUrl?: string; name: string; note?: string; onClick: () => void }> = ({ imageUrl, name, note, onClick }) => (
  <button type="button" onClick={onClick} className="artist-btn k-press artist-disc">
    <Vinyl label={isValidImageUrl(imageUrl) ? imageUrl : undefined}>
      <span className="vinyl-label">{name.slice(0, 2)}</span>
    </Vinyl>
    <span className="disc-name">{name}</span>
    {note && <span className="block text-center text-xs text-muted">{note}</span>}
  </button>
);
