import { Chess } from 'chess.js';
import { StockfishEngine } from './StockfishEngine';
import type {
  MoveAnalysis,
  GameAnalysis,
  AnalysisOptions,
  AnalysisProgress,
  MoveClassification,
} from './types';

/** Convert centipawns to win percentage (0–100). */
export function winPercent(cp: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/** Lichess accuracy formula. avgWpLoss is the average win% loss per move. */
export function calcAccuracy(avgWpLoss: number): number {
  return Math.max(
    0,
    Math.min(100, 103.1668 * Math.exp(-0.04354 * avgWpLoss) - 3.1669),
  );
}

export function classify(cpLoss: number): MoveClassification {
  if (cpLoss < 20) return 'best';
  if (cpLoss < 50) return 'good';
  if (cpLoss < 100) return 'inaccuracy';
  if (cpLoss < 300) return 'mistake';
  return 'blunder';
}

/**
 * Analyse a full game given its PGN.
 *
 * Strategy:
 *  1. Parse PGN → get FEN before every move + final FEN (N+1 positions).
 *  2. Evaluate every position with Stockfish.
 *  3. Convert all scores to white's perspective.
 *  4. For each move compare evalBefore vs evalAfter to compute cpLoss,
 *     win-% loss, and classification.
 *  5. Compute per-colour accuracy using the Lichess formula.
 */
export async function analyzeGame(
  pgn: string,
  options: AnalysisOptions = {},
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<GameAnalysis> {
  const chess = new Chess();
  chess.loadPgn(pgn);
  const history = chess.history({ verbose: true });

  if (history.length === 0) {
    return { moves: [], accuracy: { white: 100, black: 100 }, criticalMoments: [] };
  }

  // Collect all positions: FEN before move 0 … FEN after last move.
  const fens: string[] = [history[0].before];
  for (const move of history) {
    fens.push(move.after);
  }

  const engine = new StockfishEngine();
  await engine.init();

  // Evaluate every position.
  const evalsFromWhite: number[] = [];
  const bestMoves: string[] = [];

  for (let i = 0; i < fens.length; i++) {
    onProgress?.({ analyzed: i, total: fens.length });

    const fen = fens[i];
    const sideToMove = fen.split(' ')[1]; // 'w' or 'b'

    const result = await engine.analyze(fen, options);

    // score is from side-to-move; normalise to white's perspective.
    const evalFromWhite =
      sideToMove === 'w' ? result.score : -result.score;

    evalsFromWhite.push(evalFromWhite);
    bestMoves.push(result.bestMove);
  }

  engine.terminate();
  onProgress?.({ analyzed: fens.length, total: fens.length });

  // Build per-move analysis.
  const moves: MoveAnalysis[] = history.map((histMove, i) => {
    const evalBefore = evalsFromWhite[i];
    const evalAfter = evalsFromWhite[i + 1];
    const bestMove = bestMoves[i];

    // cpLoss from the perspective of the side that moved (always >= 0).
    const sign = histMove.color === 'w' ? 1 : -1;
    const cpLoss = Math.max(0, sign * (evalBefore - evalAfter));

    // Win-% loss from the perspective of the side that moved.
    const wpBefore = winPercent(sign * evalBefore);
    const wpAfter = winPercent(sign * evalAfter);
    const winPercentLoss = Math.max(0, wpBefore - wpAfter);

    return {
      plyIndex: i,
      moveNumber: Math.floor(i / 2) + 1,
      color: histMove.color as 'w' | 'b',
      san: histMove.san,
      uci: histMove.from + histMove.to + (histMove.promotion ?? ''),
      fenBefore: histMove.before,
      fenAfter: histMove.after,
      bestMove,
      evalBefore,
      evalAfter,
      cpLoss,
      classification: classify(cpLoss),
      winPercentLoss,
    };
  });

  // Per-colour accuracy.
  const byColor = (c: 'w' | 'b') => moves.filter((m) => m.color === c);
  const avgWpLoss = (ms: MoveAnalysis[]) =>
    ms.length > 0
      ? ms.reduce((s, m) => s + m.winPercentLoss, 0) / ms.length
      : 0;

  const accuracy = {
    white: Math.round(calcAccuracy(avgWpLoss(byColor('w'))) * 10) / 10,
    black: Math.round(calcAccuracy(avgWpLoss(byColor('b'))) * 10) / 10,
  };

  const criticalMoments = moves.filter(
    (m) => m.classification === 'mistake' || m.classification === 'blunder',
  );

  return { moves, accuracy, criticalMoments };
}
