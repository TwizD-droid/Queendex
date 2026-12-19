import React from 'react';
import { useTheme } from '../context/ThemeContext';

export type QueenVisualState = 'default' | 'safe' | 'conflict' | 'exploring' | 'selected';

interface QueenPieceProps {
  state?: QueenVisualState;
  sizeClass?: string;
  dragging?: boolean;
  pieceColor?: 'b' | 'w';
}

export const QueenPiece: React.FC<QueenPieceProps> = ({
  state = 'default',
  sizeClass = 'w-[88%] h-[88%]',
  dragging = false,
  pieceColor = 'b',
}) => {
  const { isWood } = useTheme();

  const shadow = dragging
    ? 'drop-shadow(0 12px 14px rgba(0, 0, 0, 0.48))'
    : 'drop-shadow(0 2px 2.5px rgba(0, 0, 0, 0.36))';

  const ringGlow =
    state === 'conflict'
      ? ' drop-shadow(0 0 4px rgba(202, 75, 67, 0.72))'
      : state === 'exploring'
      ? isWood
        ? ' drop-shadow(0 0 4px rgba(216, 187, 138, 0.65))'
        : ' drop-shadow(0 0 4px rgba(152, 195, 110, 0.65))'
      : '';

  return (
    <img
      src={`/assets/pieces/${pieceColor}q.png`}
      alt=""
      draggable={false}
      decoding="sync"
      aria-hidden="true"
      className={`${sizeClass} object-contain select-none pointer-events-none`}
      style={{ filter: `${shadow}${ringGlow}`, transform: 'translateZ(0)' }}
    />
  );
};
