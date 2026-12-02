export type AlgorithmId = 'csp' | 'backtracking' | 'local-search';

export interface QueenPos {
  col: number; // 0..7 (A..H)
  row: number; // 0..7 (1..8, bottom-to-top)
}

export type CellHighlightType =
  | 'safe'
  | 'conflict'
  | 'exploring'
  | 'explored'
  | 'attacked'
  | 'pruned'
  | 'domain-valid';

export interface CellHighlight {
  col: number;
  row: number;
  type: CellHighlightType;
}

export interface SearchTreeNode {
  id: string;
  parentId: string | null;
  col: number; // -1 for root
  row: number; // -1 for root
  depth: number;
  label: string;
  firstStepIndex: number; // 0-indexed step in trace.steps
  lastStepIndex: number;
  domainCount?: number;
  outcome: 'active' | 'solved' | 'backtracked' | 'pruned' | 'conflict';
}

export interface CallStackFrame {
  nodeId: string;
  col: number;
  row: number | null;
  depth: number;
  label: string;
  domainCount?: number;
  stepIndex: number; // 0-indexed step when frame was entered
}

export interface AlgorithmStep {
  stepNumber: number;
  queens: QueenPos[];
  highlights: CellHighlight[];
  logMessage: string;
  // Shared numeric telemetry
  assignments: number;
  backtracks: number;
  iterations: number;
  conflicts: number;
  // Backtracking & tree specifics
  searchDepth?: number;
  recursiveCalls?: number;
  positionsExplored?: number;
  pseudocodeLine?: number;
  activeNodeId?: string;
  callStack?: CallStackFrame[];
  // CSP specifics
  currentVariable?: number | null;
  domains?: number[][];
  selectedAssignment?: QueenPos | null;
  constraintsChecked?: number;
  remainingPossibilities?: number;
  // Local search specifics
  heuristicH?: number;
  queenMoves?: number;
  randomRestarts?: number;
  localMinimumDetected?: boolean;
  isRestartStep?: boolean;
  movedFrom?: QueenPos | null;
  movedTo?: QueenPos | null;
  status: 'running' | 'backtracking' | 'local-minimum' | 'restarted' | 'solved' | 'stopped';
}

export interface SolverResult {
  algorithm: AlgorithmId;
  steps: AlgorithmStep[];
  solved: boolean;
  finalQueens: QueenPos[];
  searchTree?: SearchTreeNode[];
  metrics: {
    assignments: number;
    backtracks: number | null;
    iterations: number;
    conflicts: number;
    executionTimeMs: number;
    solutionStatus: 'Solved' | 'Local Minimum' | 'Unfinished';
  };
  heuristicHistory: { iteration: number; h: number; restart?: boolean }[];
}
