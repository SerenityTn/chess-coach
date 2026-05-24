/**
 * Integration tests for analyzeGame().
 *
 * StockfishEngine is mocked so tests run without a Web Worker or WASM binary.
 * Each test controls the sequence of `engine.analyze()` return values to drive
 * specific cpLoss and classification outcomes, then asserts on the resulting
 * MoveAnalysis objects, accuracy scores, and criticalMoments array.
 *
 * Score conventions used throughout:
 *   - engine.analyze() returns score from the SIDE-TO-MOVE's perspective
 *   - analyzeGame normalises to white's perspective:
 *       evalFromWhite = (sideToMove === 'w') ? score : -score
 *   - cpLoss for the mover = max(0, sign * (evalBefore - evalAfter))
 *       where sign = +1 for white, -1 for black
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock StockfishEngine before importing analyzeGame so the module factory
// replaces the class before analyzeGame.ts imports it.
vi.mock('../engine/StockfishEngine', () => ({
  StockfishEngine: vi.fn(),
}));

import { analyzeGame } from '../engine/analyzeGame';
import { StockfishEngine } from '../engine/StockfishEngine';

const MockEngine = vi.mocked(StockfishEngine);

// ── helpers ───────────────────────────────────────────────────────────────────

interface FakeResult {
  bestMove: string;
  score: number;
  isMate: boolean;
  mateIn?: number;
}

/** Configure the mock engine to return `results` in sequence for analyze() calls. */
function setupEngine(results: FakeResult[]) {
  const analyzeMock = vi.fn();
  results.forEach((r) => analyzeMock.mockResolvedValueOnce(r));

  MockEngine.mockImplementation(() => ({
    init: vi.fn().mockResolvedValue(undefined),
    analyze: analyzeMock,
    terminate: vi.fn(),
  }) as unknown as InstanceType<typeof StockfishEngine>);

  return analyzeMock;
}

const cp = (score: number, bestMove = 'e2e4'): FakeResult => ({
  bestMove,
  score,
  isMate: false,
});

const mate = (mateIn: number, bestMove = 'e2e4'): FakeResult => ({
  bestMove,
  score: mateIn > 0 ? 9999 : -9999,
  isMate: true,
  mateIn,
});

// Simple 2-move game: 3 FENs to evaluate (before e4, after e4 / before e5, after e5)
const TWO_MOVE_PGN = '1. e4 e5';

// ── empty game guard ──────────────────────────────────────────────────────────

describe('analyzeGame — empty / no-move games', () => {
  beforeEach(() => {
    setupEngine([]);
  });

  it('returns empty result when PGN has no moves', async () => {
    const result = await analyzeGame('');
    expect(result.moves).toHaveLength(0);
    expect(result.accuracy.white).toBe(100);
    expect(result.accuracy.black).toBe(100);
    expect(result.criticalMoments).toHaveLength(0);
  });
});

// ── perfect play ──────────────────────────────────────────────────────────────

describe('analyzeGame — perfect play (0 cp loss every move)', () => {
  it('classifies all moves as "best" when engine score is flat', async () => {
    // All positions evaluate to 0 → evalFromWhite=0 everywhere → cpLoss=0
    setupEngine([cp(0), cp(0), cp(0)]);

    const result = await analyzeGame(TWO_MOVE_PGN);

    expect(result.moves).toHaveLength(2);
    result.moves.forEach((m) => {
      expect(m.cpLoss).toBe(0);
      expect(m.classification).toBe('best');
    });
  });

  it('gives 100% accuracy to both sides on perfect play', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.accuracy.white).toBeCloseTo(100, 0);
    expect(result.accuracy.black).toBeCloseTo(100, 0);
  });

  it('produces no critical moments on perfect play', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.criticalMoments).toHaveLength(0);
  });
});

// ── move classification ───────────────────────────────────────────────────────

describe('analyzeGame — move classification by cpLoss', () => {
  /**
   * Setup for white making move e4:
   *   pos-0 (white to move): engine score from white's POV = evalBefore
   *   pos-1 (black to move): engine score from black's POV = -(evalAfter)
   *   pos-2 (white to move): engine score for final pos (used for black's e5 loss)
   *
   * cpLoss_white = max(0, 1 * (evalFromWhite[0] - evalFromWhite[1]))
   *             = max(0, pos0_score - (-pos1_score))
   *             = max(0, pos0_score + pos1_score)
   */

  it('classifies white move as "good" (cpLoss 20–49)', async () => {
    // evalFromWhite[0] = 50 (white to move, score from white's POV)
    // evalFromWhite[1] = 50-30 = 20 (black to move, engine score from black's POV = -20, evalFromWhite = 20)
    // cpLoss_white = 50 - 20 = 30 → "good"
    setupEngine([cp(50), cp(-20), cp(0)]); // pos1 engine score: black has slight edge → -20 from black = +20 from white? no...
    // Let me be precise:
    // pos0: white to move, score=50 → evalFromWhite=50
    // pos1: black to move, score=20 → evalFromWhite=-20
    // cpLoss_white = max(0, 1*(50 - (-20))) = 70 → mistake range
    // Re-derive for "good" (cpLoss 20-49):
    // Need evalFromWhite[0] - evalFromWhite[1] in [20,49]
    // e.g., evalFromWhite[0]=30, evalFromWhite[1]=0
    // pos0: white to move, score=30 → evalFromWhite=30
    // pos1: black to move, score=0 → evalFromWhite=0
    // cpLoss_white = 30-0 = 30 → "good"
    setupEngine([cp(30), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].cpLoss).toBe(30);
    expect(result.moves[0].classification).toBe('good');
  });

  it('classifies white move as "inaccuracy" (cpLoss 50–99)', async () => {
    // evalFromWhite[0]=80, evalFromWhite[1]=10 → cpLoss=70 → inaccuracy
    // pos0: white to move, score=80 → evalFromWhite=80
    // pos1: black to move, score=-10 → evalFromWhite=10
    setupEngine([cp(80), cp(-10), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].cpLoss).toBe(70);
    expect(result.moves[0].classification).toBe('inaccuracy');
  });

  it('classifies white move as "mistake" (cpLoss 100–299)', async () => {
    // evalFromWhite[0]=150, evalFromWhite[1]=0 → cpLoss=150 → mistake
    setupEngine([cp(150), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].cpLoss).toBe(150);
    expect(result.moves[0].classification).toBe('mistake');
  });

  it('classifies white move as "blunder" (cpLoss >= 300)', async () => {
    // evalFromWhite[0]=300, evalFromWhite[1]=-100 → cpLoss=400 → blunder
    // pos1: black to move, score=100 (black has big advantage from black's POV) → evalFromWhite=-100
    setupEngine([cp(300), cp(100), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].cpLoss).toBe(400);
    expect(result.moves[0].classification).toBe('blunder');
  });

  it('never produces negative cpLoss (improving moves floor at 0)', async () => {
    // White plays a move that improves the position
    // evalFromWhite[0]=10, evalFromWhite[1]=50 → sign*(10-50)=-40 → max(0,-40)=0
    // pos1: black to move, score=-50 (black is worse from black's POV) → evalFromWhite=50
    setupEngine([cp(10), cp(-50), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].cpLoss).toBeGreaterThanOrEqual(0);
  });
});

// ── black move analysis ───────────────────────────────────────────────────────

describe('analyzeGame — black move cpLoss', () => {
  it('computes cpLoss from black perspective correctly', async () => {
    // Black move (e5): sign = -1
    // cpLoss_black = max(0, -1*(evalFromWhite[1] - evalFromWhite[2]))
    // Scenario: after e4 white is +20, but black plays a weak e5 making it +120 for white
    // evalFromWhite[1] = 20 (pos after e4, before e5, black to move)
    //   pos1 engine: black to move, position is -20 from black's POV → score=-20, evalFromWhite=20
    // evalFromWhite[2] = 120 (pos after e5, white to move)
    //   pos2 engine: white to move, score=120, evalFromWhite=120
    // cpLoss_black = max(0, -1*(20 - 120)) = max(0, 100) = 100 → mistake
    setupEngine([cp(0), cp(-20), cp(120)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    const blackMove = result.moves[1];
    expect(blackMove.color).toBe('b');
    expect(blackMove.cpLoss).toBe(100);
    expect(blackMove.classification).toBe('mistake');
  });
});

// ── critical moments ──────────────────────────────────────────────────────────

describe('analyzeGame — criticalMoments', () => {
  it('includes blunders in criticalMoments', async () => {
    // White blunders: evalFromWhite goes 300 → -100 (cpLoss_white=400, blunder)
    // Black's e5: evalFromWhite[1]=-100, evalFromWhite[2]=-100 → cpLoss_black=0 (best)
    // pos2: white to move, score=-100 → evalFromWhite=-100
    setupEngine([cp(300), cp(100), cp(-100)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.criticalMoments).toHaveLength(1);
    expect(result.criticalMoments[0].classification).toBe('blunder');
  });

  it('includes mistakes in criticalMoments', async () => {
    setupEngine([cp(150), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.criticalMoments).toHaveLength(1);
    expect(result.criticalMoments[0].classification).toBe('mistake');
  });

  it('does not include inaccuracies in criticalMoments', async () => {
    setupEngine([cp(80), cp(-10), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.criticalMoments).toHaveLength(0);
  });

  it('does not include best/good moves in criticalMoments', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.criticalMoments).toHaveLength(0);
  });
});

// ── move metadata ─────────────────────────────────────────────────────────────

describe('analyzeGame — MoveAnalysis field correctness', () => {
  it('assigns plyIndex starting at 0 for the first move', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].plyIndex).toBe(0);
    expect(result.moves[1].plyIndex).toBe(1);
  });

  it('assigns moveNumber 1 for the first full move pair', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].moveNumber).toBe(1);
    expect(result.moves[1].moveNumber).toBe(1);
  });

  it('assigns correct color per move', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].color).toBe('w');
    expect(result.moves[1].color).toBe('b');
  });

  it('records the SAN of each move', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].san).toBe('e4');
    expect(result.moves[1].san).toBe('e5');
  });

  it('records the bestMove from the engine for each position', async () => {
    setupEngine([cp(0, 'e2e4'), cp(0, 'd7d5'), cp(0, 'd2d4')]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].bestMove).toBe('e2e4');
    expect(result.moves[1].bestMove).toBe('d7d5');
  });

  it('records evalBefore and evalAfter in white-perspective centipawns', async () => {
    // pos0: white to move, score=50 → evalFromWhite=50
    // pos1: black to move, score=-30 → evalFromWhite=30
    // pos2: white to move, score=10 → evalFromWhite=10
    setupEngine([cp(50), cp(-30), cp(10)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].evalBefore).toBe(50);
    expect(result.moves[0].evalAfter).toBe(30);
    expect(result.moves[1].evalBefore).toBe(30);
    expect(result.moves[1].evalAfter).toBe(10);
  });
});

// ── mate handling ─────────────────────────────────────────────────────────────

describe('analyzeGame — mate score handling', () => {
  it('uses 9999 sentinel for forced mate (white mating)', async () => {
    // pos0: white to move, engine sees mate in 2 → score=9999
    // evalFromWhite = 9999
    setupEngine([mate(2), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].evalBefore).toBe(9999);
  });

  it('uses -9999 sentinel when mated (black has forced mate)', async () => {
    // pos0: white to move, engine sees black mating → score=-9999
    // evalFromWhite = -9999
    setupEngine([mate(-2), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    expect(result.moves[0].evalBefore).toBe(-9999);
  });
});

// ── progress reporting ────────────────────────────────────────────────────────

describe('analyzeGame — progress callback', () => {
  it('calls onProgress for each position analyzed', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const onProgress = vi.fn();
    await analyzeGame(TWO_MOVE_PGN, {}, onProgress);

    // 2 moves → 3 FENs, so onProgress called 3 times during the loop (i=0,1,2)
    // plus once more at the end with analyzed=total
    expect(onProgress).toHaveBeenCalledTimes(4);
  });

  it('final onProgress call has analyzed === total', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const onProgress = vi.fn();
    await analyzeGame(TWO_MOVE_PGN, {}, onProgress);
    const lastCall = onProgress.mock.calls[onProgress.mock.calls.length - 1][0];
    expect(lastCall.analyzed).toBe(lastCall.total);
  });

  it('onProgress total equals number of FENs (N+1 for N moves)', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const onProgress = vi.fn();
    await analyzeGame(TWO_MOVE_PGN, {}, onProgress);
    const firstCall = onProgress.mock.calls[0][0];
    expect(firstCall.total).toBe(3); // 2 moves → 3 FENs
  });
});

// ── engine lifecycle ──────────────────────────────────────────────────────────

describe('analyzeGame — engine lifecycle', () => {
  it('calls engine.init() exactly once', async () => {
    const analyzeMock = setupEngine([cp(0), cp(0), cp(0)]);
    const initMock = vi.fn().mockResolvedValue(undefined);
    MockEngine.mockImplementation(() => ({
      init: initMock,
      analyze: analyzeMock,
      terminate: vi.fn(),
    }) as unknown as InstanceType<typeof StockfishEngine>);

    await analyzeGame(TWO_MOVE_PGN);
    expect(initMock).toHaveBeenCalledTimes(1);
  });

  it('calls engine.terminate() after analysis completes', async () => {
    const terminateMock = vi.fn();
    const analyzeMock = setupEngine([cp(0), cp(0), cp(0)]);
    MockEngine.mockImplementation(() => ({
      init: vi.fn().mockResolvedValue(undefined),
      analyze: analyzeMock,
      terminate: terminateMock,
    }) as unknown as InstanceType<typeof StockfishEngine>);

    await analyzeGame(TWO_MOVE_PGN);
    expect(terminateMock).toHaveBeenCalledTimes(1);
  });

  it('calls engine.analyze() once per FEN (N+1 times for N moves)', async () => {
    const analyzeMock = setupEngine([cp(0), cp(0), cp(0)]);
    await analyzeGame(TWO_MOVE_PGN);
    expect(analyzeMock).toHaveBeenCalledTimes(3);
  });

  it('passes depth option through to engine.analyze()', async () => {
    const analyzeMock = setupEngine([cp(0), cp(0), cp(0)]);
    await analyzeGame(TWO_MOVE_PGN, { depth: 20 });
    expect(analyzeMock).toHaveBeenCalledWith(expect.any(String), { depth: 20 });
  });
});

// ── accuracy calculation ──────────────────────────────────────────────────────

describe('analyzeGame — accuracy calculation', () => {
  it('accuracy is rounded to one decimal place', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    const white = result.accuracy.white;
    expect(white).toBe(Math.round(white * 10) / 10);
  });

  it('accuracy decreases when moves have cpLoss', async () => {
    setupEngine([cp(0), cp(0), cp(0)]);
    const perfect = await analyzeGame(TWO_MOVE_PGN);
    // Now make white blunder; black plays equally (cpLoss_black=0)
    setupEngine([cp(300), cp(100), cp(-100)]);
    const withBlunder = await analyzeGame(TWO_MOVE_PGN);
    expect(withBlunder.accuracy.white).toBeLessThan(perfect.accuracy.white);
  });

  it('assigns accuracy independently to white and black', async () => {
    // White plays perfectly (0 cp loss); black blunders
    // evalFromWhite[0]=0 (white to move, score=0)
    // evalFromWhite[1]=0 (black to move, score=0 → evalFromWhite=0)
    //   cpLoss_white = 0 - 0 = 0
    // evalFromWhite[2]=200 (white to move, score=200)
    //   cpLoss_black = max(0, -1*(0-200)) = 200 → mistake
    setupEngine([cp(0), cp(0), cp(200)]);
    const result = await analyzeGame(TWO_MOVE_PGN);
    // White should be close to 100%, black significantly lower
    expect(result.accuracy.white).toBeGreaterThan(result.accuracy.black);
  });
});
