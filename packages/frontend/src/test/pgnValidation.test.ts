import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';

// Mirrors the validatePgn logic in PgnImport.tsx so we can test it in isolation.
function validatePgn(pgn: string): boolean {
  try {
    const chess = new Chess();
    chess.loadPgn(pgn.trim());
    return chess.history().length > 0;
  } catch {
    return false;
  }
}

// ─── helpers ──────────────────────────────────────────────────────────────────

const OPERA_GAME = `[Event "Paris Opera"]
[White "Morphy"]
[Black "Duke Karl"]
[Result "1-0"]
1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7
8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7
14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8# 1-0`;

const SCHOLARS_MATE = '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#';
const MINIMAL_GAME = '1. e4 e5';

// ─── PGN validation ───────────────────────────────────────────────────────────

describe('validatePgn', () => {
  // ── valid inputs ──

  it('accepts Opera Game PGN with headers', () => {
    expect(validatePgn(OPERA_GAME)).toBe(true);
  });

  it('accepts Scholars Mate', () => {
    expect(validatePgn(SCHOLARS_MATE)).toBe(true);
  });

  it('accepts minimal two-move game', () => {
    expect(validatePgn(MINIMAL_GAME)).toBe(true);
  });

  it('accepts PGN with leading/trailing whitespace', () => {
    expect(validatePgn(`  ${MINIMAL_GAME}  `)).toBe(true);
  });

  it('accepts PGN with move result tokens', () => {
    expect(validatePgn('1. d4 d5 2. c4 1/2-1/2')).toBe(true);
  });

  it('accepts PGN with only headers and a complete game', () => {
    const pgn = '[White "Alice"]\n[Black "Bob"]\n1. e4 c5 2. Nf3 d6';
    expect(validatePgn(pgn)).toBe(true);
  });

  // ── invalid inputs ──

  it('rejects empty string', () => {
    expect(validatePgn('')).toBe(false);
  });

  it('rejects whitespace-only string', () => {
    expect(validatePgn('   ')).toBe(false);
  });

  it('rejects garbled text', () => {
    expect(validatePgn('hello world this is not chess')).toBe(false);
  });

  it('rejects illegal moves', () => {
    // Kf3 from starting position is illegal (own pieces in the way)
    expect(validatePgn('1. Kf3')).toBe(false);
  });

  it('rejects PGN with only headers and no moves', () => {
    const headersOnly = '[White "Alice"]\n[Black "Bob"]';
    expect(validatePgn(headersOnly)).toBe(false);
  });

  it('rejects valid headers followed by invalid moves', () => {
    expect(validatePgn('[White "Alice"]\n1. e4 e9')).toBe(false);
  });
});

// ─── PGN parsing correctness (via chess.js) ───────────────────────────────────

describe('PGN parsing via chess.js', () => {
  it('extracts correct move count for Opera Game', () => {
    const chess = new Chess();
    chess.loadPgn(OPERA_GAME);
    // 17 full moves = 17*2 - 1 (black lost last) = 33 half-moves
    // Actually Morphy mates on move 17 so black plays 16 full moves → 16*2+1=33 ply
    expect(chess.history().length).toBe(33);
  });

  it('extracts correct move count for Scholars Mate', () => {
    const chess = new Chess();
    chess.loadPgn(SCHOLARS_MATE);
    expect(chess.history().length).toBe(7);
  });

  it('loadPgn produces verbose history with before/after FEN', () => {
    const chess = new Chess();
    chess.loadPgn(MINIMAL_GAME);
    const history = chess.history({ verbose: true });
    expect(history.length).toBe(2);
    expect(history[0].before).toMatch(/^rnbqkbnr\/pppppppp\/8\/8\/8\/8\/PPPPPPPP\/RNBQKBNR/);
    expect(history[0].after).toMatch(/^rnbqkbnr\/pppppppp\/8\/8\/4P3\/8\/PPPP1PPP\/RNBQKBNR/);
  });

  it('first FEN in verbose history matches initial position', () => {
    const chess = new Chess();
    chess.loadPgn(OPERA_GAME);
    const history = chess.history({ verbose: true });
    const initialFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(history[0].before).toBe(initialFen);
  });

  it('correctly identifies en passant moves', () => {
    // 1. e4 e5 2. d4 exd4 3. c4 d3 — not en passant, try a known one:
    // 1. e4 d5 2. e5 f5 3. exf6  (en passant capture)
    const chess = new Chess();
    chess.loadPgn('1. e4 d5 2. e5 f5 3. exf6');
    const history = chess.history({ verbose: true });
    const lastMove = history[history.length - 1];
    expect(lastMove.san).toBe('exf6');
    expect(lastMove.flags).toContain('e'); // 'e' = en passant in chess.js
  });

  it('correctly records promotion', () => {
    const chess = new Chess();
    // a-pawn races to a8, capturing the rook; both sides promote
    chess.loadPgn('1. a4 h5 2. a5 h4 3. a6 h3 4. axb7 hxg2 5. bxa8=Q gxh1=Q');
    const history = chess.history({ verbose: true });
    const promotionMove = history.find((m) => m.promotion);
    expect(promotionMove).toBeDefined();
    expect(promotionMove!.promotion).toBe('q');
  });
});

// ─── Edge case: FEN extraction for analysis ───────────────────────────────────

describe('FEN array construction for analyzeGame', () => {
  it('produces N+1 FENs for N moves', () => {
    const chess = new Chess();
    chess.loadPgn(SCHOLARS_MATE);
    const history = chess.history({ verbose: true });
    // fens = [history[0].before, ...history.map(m => m.after)]
    const fens: string[] = [history[0].before];
    for (const move of history) fens.push(move.after);
    expect(fens.length).toBe(history.length + 1);
  });

  it('FEN side-to-move alternates correctly', () => {
    const chess = new Chess();
    chess.loadPgn(MINIMAL_GAME);
    const history = chess.history({ verbose: true });
    const fens: string[] = [history[0].before];
    for (const move of history) fens.push(move.after);

    // Position 0 (before white's move 1): white to move
    expect(fens[0].split(' ')[1]).toBe('w');
    // Position 1 (after e4, before black's move): black to move
    expect(fens[1].split(' ')[1]).toBe('b');
    // Position 2 (after e5, before white's move 2): white to move
    expect(fens[2].split(' ')[1]).toBe('w');
  });
});
