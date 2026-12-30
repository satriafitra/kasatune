import React from 'react';

export interface KasatuneLogoProps {
  size?: number | string;
  className?: string;
  rounded?: string;
}

export const KasatuneLogoIcon: React.FC<KasatuneLogoProps> = ({
  size = 32,
  className = '',
  rounded = 'rounded-lg',
}) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative overflow-hidden bg-white flex items-center justify-center flex-shrink-0 select-none shadow-sm ${rounded} ${className}`}
    >
      <img
        src="/kasatune-logo.jpg"
        alt="Kasatune"
        className="w-full h-full object-contain"
        draggable={false}
      />
    </div>
  );
};

/** The bare mark, in the colour of the text around it. On the deck the dot follows the text colour too. */
export const KasatuneMark: React.FC<{ className?: string; dot?: string }> = ({ className = 'h-5', dot = 'currentColor' }) => (
  <svg viewBox="140 212 452 312" className={`${className} w-auto`} aria-hidden="true">
    <path
      fill="currentColor"
      d="M147 455C155 350 205 220 300 220C385 220 415 300 447 390C455 415 468 435 481 435C505 435 522 400 522 330C560 330 585 360 585 395C575 460 545 508 480 508C420 508 390 455 372 395C352 335 332 294 300 294C245 294 220 400 213 515C175 517 147 490 147 455Z"
    />
    <circle cx="552" cy="257" r="37" fill={dot} />
  </svg>
);
