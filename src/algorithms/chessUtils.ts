import { QueenPos } from './types';

export const FILES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
export const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

export function formatSquare(col: number, row: number): string {
  return `${FILES[col]}${RANKS[row]}`;
}

export function formatColRow(col: number, row: number): string {
  return `Column ${col + 1} (${FILES[col]}), Row ${row + 1}`;
}

export function queensAttackEachOther(a: QueenPos, b: QueenPos): boolean {
  if (a.col === b.col && a.row === b.row) return false;
  if (a.col === b.col) return true;
  if (a.row === b.row) return true;
  return Math.abs(a.col - b.col) === Math.abs(a.row - b.row);
}

export function getAttackingPairs(queens: QueenPos[]): Array<[QueenPos, QueenPos]> {
  const pairs: Array<[QueenPos, QueenPos]> = [];
  for (let i = 0; i < queens.length; i++) {
    for (let j = i + 1; j < queens.length; j++) {
      if (queensAttackEachOther(queens[i], queens[j])) {
        pairs.push([queens[i], queens[j]]);
      }
    }
  }
  return pairs;
}

export function countAttackingPairs(queens: QueenPos[]): number {
  let count = 0;
  for (let i = 0; i < queens.length; i++) {
    for (let j = i + 1; j < queens.length; j++) {
      if (queensAttackEachOther(queens[i], queens[j])) {
        count++;
      }
    }
  }
  return count;
}

export function getConflictingKeys(queens: QueenPos[]): Set<string> {
  const keys = new Set<string>();
  for (let i = 0; i < queens.length; i++) {
    for (let j = i + 1; j < queens.length; j++) {
      if (queensAttackEachOther(queens[i], queens[j])) {
        keys.add(`${queens[i].col},${queens[i].row}`);
        keys.add(`${queens[j].col},${queens[j].row}`);
      }
    }
  }
  return keys;
}

export function getAttackedSquaresByQueen(queen: QueenPos): Set<string> {
  const squares = new Set<string>();
  for (let c = 0; c < 8; c++) {
    for (let r = 0; r < 8; r++) {
      if (c === queen.col && r === queen.row) continue;
      if (queensAttackEachOther(queen, { col: c, row: r })) {
        squares.add(`${c},${r}`);
      }
    }
  }
  return squares;
}

export function isPositionSafe(queens: QueenPos[], candidate: QueenPos): boolean {
  for (const q of queens) {
    if (queensAttackEachOther(q, candidate)) {
      return false;
    }
  }
  return true;
}

export function generateRandomColumnArrangement(): QueenPos[] {
  const queens: QueenPos[] = [];
  for (let col = 0; col < 8; col++) {
    const row = Math.floor(Math.random() * 8);
    queens.push({ col, row });
  }
  return queens;
}

export function isValidSolution(queens: QueenPos[]): boolean {
  return queens.length === 8 && countAttackingPairs(queens) === 0;
}

export function boardArrayToQueens(cols: (number | null)[]): QueenPos[] {
  const res: QueenPos[] = [];
  for (let col = 0; col < cols.length; col++) {
    const row = cols[col];
    if (row !== null && row !== undefined) {
      res.push({ col, row });
    }
  }
  return res;
}

export interface SquareSafetyInfo {
  col: number;
  row: number;
  occupied: boolean;
  attackers: QueenPos[];
  conflictCount: number;
  safetyLevel: 'safe' | 'caution' | 'danger' | 'occupied';
}

export function computeBoardHeatmap(queens: QueenPos[]): Map<string, SquareSafetyInfo> {
  const occupiedSet = new Set(queens.map((q) => `${q.col},${q.row}`));
  const map = new Map<string, SquareSafetyInfo>();

  for (let col = 0; col < 8; col++) {
    for (let row = 0; row < 8; row++) {
      const key = `${col},${row}`;
      const occupied = occupiedSet.has(key);
      const candidate: QueenPos = { col, row };
      const attackers = queens.filter((q) => queensAttackEachOther(q, candidate));
      const conflictCount = attackers.length;
      const safetyLevel: SquareSafetyInfo['safetyLevel'] = occupied
        ? 'occupied'
        : conflictCount === 0
        ? 'safe'
        : conflictCount === 1
        ? 'caution'
        : 'danger';

      map.set(key, {
        col,
        row,
        occupied,
        attackers,
        conflictCount,
        safetyLevel,
      });
    }
  }

  return map;
}
