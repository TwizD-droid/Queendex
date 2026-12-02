import React from 'react';

export type QueenVisualState = 'default' | 'safe' | 'conflict' | 'exploring' | 'selected';

interface QueenPieceProps {
  state?: QueenVisualState;
  sizeClass?: string;
}

export const QueenPiece: React.FC<QueenPieceProps> = ({
  state = 'default',
  sizeClass = 'w-[82%] h-[82%]',
}) => {
  // Rich black queen silhouette across all states with subtle semantic band/finial accents
  const palettes: Record<
    QueenVisualState,
    { fill: string; stroke: string; band: string; jewel: string }
  > = {
    default: {
      fill: '#161514',
      stroke: '#090908',
      band: '#EEEED2',
      jewel: '#161514',
    },
    safe: {
      fill: '#161514',
      stroke: '#090908',
      band: '#98C36E',
      jewel: '#2E4F1D',
    },
    conflict: {
      fill: '#161514',
      stroke: '#7A1E19',
      band: '#F28B82',
      jewel: '#CA4B43',
    },
    exploring: {
      fill: '#161514',
      stroke: '#5C4609',
      band: '#F6F669',
      jewel: '#C5A028',
    },
    selected: {
      fill: '#161514',
      stroke: '#F6F669',
      band: '#F6F669',
      jewel: '#161514',
    },
  };

  const p = palettes[state];

  return (
    <svg
      viewBox="0 0 45 45"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${sizeClass} select-none pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.28)]`}
      aria-hidden="true"
    >
      {/* Five crown finial spheres */}
      <circle cx="6" cy="12" r="2.75" fill={p.jewel} stroke={p.stroke} strokeWidth="1.4" className="transition-colors duration-200" />
      <circle cx="14" cy="9" r="2.75" fill={p.jewel} stroke={p.stroke} strokeWidth="1.4" className="transition-colors duration-200" />
      <circle cx="22.5" cy="8" r="2.75" fill={p.jewel} stroke={p.stroke} strokeWidth="1.4" className="transition-colors duration-200" />
      <circle cx="31" cy="9" r="2.75" fill={p.jewel} stroke={p.stroke} strokeWidth="1.4" className="transition-colors duration-200" />
      <circle cx="39" cy="12" r="2.75" fill={p.jewel} stroke={p.stroke} strokeWidth="1.4" className="transition-colors duration-200" />

      {/* Main Neo Queen body & flared spikes */}
      <path
        d="M9 26C17.5 24.5 30 24.5 36 26L38.5 13.5L31 25L30.7 10.9L25.5 24.5L22.5 10L19.5 24.5L14.3 10.9L14 25L6.5 13.5L9 26Z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        className="transition-colors duration-200"
      />

      {/* Base collar & curved pedestal */}
      <path
        d="M9 26C9 28 10.5 28 11.5 30C12.5 31.5 12.5 31 12 33.5C10.5 34.5 10.5 36 10.5 36C9 37.5 11 38.5 11 38.5C17.5 39.5 27.5 39.5 34 38.5C34 38.5 35.5 37.5 34 36C34 36 34.5 34.5 33 33.5C32.5 31 32.5 31.5 33.5 30C34.5 28 36 28 36 26C27.5 24.5 17.5 24.5 9 26Z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
        className="transition-colors duration-200"
      />

      {/* Crisp horizontal interior bands */}
      <path
        d="M11.5 30C15 29 30 29 33.5 30"
        stroke={p.band}
        strokeWidth="1.25"
        strokeLinecap="round"
        className="transition-colors duration-200"
      />
      <path
        d="M12 33.5C18 32.5 27 32.5 33 33.5"
        stroke={p.band}
        strokeWidth="1.25"
        strokeLinecap="round"
        className="transition-colors duration-200"
      />
      <path
        d="M11 36.2C17.5 35.4 27.5 35.4 34 36.2"
        stroke={p.band}
        strokeWidth="1.2"
        strokeLinecap="round"
        className="transition-colors duration-200"
      />
    </svg>
  );
};
