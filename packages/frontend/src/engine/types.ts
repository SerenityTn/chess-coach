export type MoveClassification = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export interface MoveAnalysis {
  plyIndex: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  bestMove: string;
  evalBefore: number; // centipawns from white's perspective
  evalAfter: number; // centipawns from white's perspective
  cpLoss: number; // centipawn loss vs best move (>= 0)
  classification: MoveClassification;
  winPercentLoss: number; // win% lost by the moving player (>= 0)
}

export interface GameAccuracy {
  white: number; // 0–100
  black: number; // 0–100
}

export interface GameAnalysis {
  moves: MoveAnalysis[];
  accuracy: GameAccuracy;
  criticalMoments: MoveAnalysis[]; // blunders and mistakes
}

export interface AnalysisOptions {
  depth?: number; // engine depth per position (default 15)
  moveTimeMs?: number; // ms per position — overrides depth when set
}

export interface AnalysisProgress {
  analyzed: number;
  total: number;
}
