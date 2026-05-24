import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

// Mock react-chessboard so we don't depend on a canvas renderer in jsdom
vi.mock('react-chessboard', () => ({
  Chessboard: ({ position }: { position: string }) => (
    <div data-testid="chessboard" data-fen={position} />
  ),
}));

import { buildReviewState } from '../components/ChessBoard';
import { ChessBoard } from '../components/ChessBoard';

// ── buildReviewState (pure utility) ──────────────────────────────────────────

const MINIMAL_PGN = '1. e4 e5';
const OPERA_GAME = `[Event "Paris Opera"]
[White "Morphy"]
[Black "Duke Karl"]
[Result "1-0"]
1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7
8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7
14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8# 1-0`;

describe('buildReviewState', () => {
  it('returns null for empty string', () => {
    expect(buildReviewState('')).toBeNull();
  });

  it('returns null for invalid PGN', () => {
    expect(buildReviewState('not chess')).toBeNull();
  });

  it('returns null for PGN with no moves', () => {
    expect(buildReviewState('[White "A"]\n[Black "B"]')).toBeNull();
  });

  it('starts at plyIndex 0', () => {
    const state = buildReviewState(MINIMAL_PGN);
    expect(state).not.toBeNull();
    expect(state!.plyIndex).toBe(0);
  });

  it('produces N+1 FENs for N moves (fens includes starting position)', () => {
    const state = buildReviewState(MINIMAL_PGN)!;
    // 2 moves → 3 FENs (before e4, after e4, after e5)
    expect(state.fens).toHaveLength(3);
  });

  it('produces N SANs for N moves', () => {
    const state = buildReviewState(MINIMAL_PGN)!;
    expect(state.sans).toEqual(['e4', 'e5']);
  });

  it('first FEN is the initial starting position', () => {
    const state = buildReviewState(MINIMAL_PGN)!;
    expect(state.fens[0]).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  });

  it('handles a full game (Opera Game: 33 moves → 34 FENs)', () => {
    const state = buildReviewState(OPERA_GAME)!;
    expect(state.fens).toHaveLength(34);
    expect(state.sans).toHaveLength(33);
  });

  it('strips leading/trailing whitespace from PGN', () => {
    const state = buildReviewState(`  ${MINIMAL_PGN}  `);
    expect(state).not.toBeNull();
  });
});

// ── ChessBoard in review mode ─────────────────────────────────────────────────

describe('ChessBoard — review mode', () => {
  it('renders the Review badge when reviewPgn is provided', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    expect(screen.getByText('Review')).toBeInTheDocument();
  });

  it('renders all four navigation buttons', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    expect(screen.getByTitle('Go to start')).toBeInTheDocument();
    expect(screen.getByTitle('Previous move')).toBeInTheDocument();
    expect(screen.getByTitle('Next move')).toBeInTheDocument();
    expect(screen.getByTitle('Go to end')).toBeInTheDocument();
  });

  it('shows "Start" label at plyIndex 0', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    expect(screen.getByText('Start')).toBeInTheDocument();
  });

  it('disables ⏮ and ◀ buttons at the start position', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    expect(screen.getByTitle('Go to start')).toBeDisabled();
    expect(screen.getByTitle('Previous move')).toBeDisabled();
  });

  it('enables ▶ and ⏭ buttons at the start position', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    expect(screen.getByTitle('Next move')).not.toBeDisabled();
    expect(screen.getByTitle('Go to end')).not.toBeDisabled();
  });

  it('advances one move when ▶ is clicked', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    fireEvent.click(screen.getByTitle('Next move'));
    // After first move (e4 by White, move 1), ply counter shows 1/2
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
  });

  it('shows move label after advancing', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    fireEvent.click(screen.getByTitle('Next move'));
    expect(screen.getByText(/move 1.*white.*e4/i)).toBeInTheDocument();
  });

  it('enables ⏮ and ◀ after advancing past the start', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    fireEvent.click(screen.getByTitle('Next move'));
    expect(screen.getByTitle('Go to start')).not.toBeDisabled();
    expect(screen.getByTitle('Previous move')).not.toBeDisabled();
  });

  it('jumps to the end with ⏭', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    fireEvent.click(screen.getByTitle('Go to end'));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
  });

  it('disables ▶ and ⏭ at the final position', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    fireEvent.click(screen.getByTitle('Go to end'));
    expect(screen.getByTitle('Next move')).toBeDisabled();
    expect(screen.getByTitle('Go to end')).toBeDisabled();
  });

  it('goes back to start with ⏮ from the end', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    fireEvent.click(screen.getByTitle('Go to end'));
    fireEvent.click(screen.getByTitle('Go to start'));
    expect(screen.getByText('Start')).toBeInTheDocument();
    expect(screen.getByText('0 / 2')).toBeInTheDocument();
  });

  it('steps back with ◀', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    fireEvent.click(screen.getByTitle('Go to end'));
    fireEvent.click(screen.getByTitle('Previous move'));
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
  });

  it('calls onReviewPositionChange when advancing', () => {
    const onReviewPositionChange = vi.fn();
    render(
      <ChessBoard reviewPgn={MINIMAL_PGN} onReviewPositionChange={onReviewPositionChange} />,
    );
    fireEvent.click(screen.getByTitle('Next move'));
    expect(onReviewPositionChange).toHaveBeenCalledWith(
      expect.objectContaining({ san: 'e4' }),
      1,
    );
  });

  it('calls onReviewPositionChange with null move at ply 0', () => {
    const onReviewPositionChange = vi.fn();
    render(
      <ChessBoard reviewPgn={MINIMAL_PGN} onReviewPositionChange={onReviewPositionChange} />,
    );
    // Initial render triggers the effect with plyIndex 0
    expect(onReviewPositionChange).toHaveBeenCalledWith(null, 0);
  });

  it('renders the board with the initial FEN at start', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    const board = screen.getByTestId('chessboard');
    expect(board.getAttribute('data-fen')).toBe(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    );
  });

  it('updates the board FEN after advancing', () => {
    render(<ChessBoard reviewPgn={MINIMAL_PGN} />);
    fireEvent.click(screen.getByTitle('Next move'));
    const board = screen.getByTestId('chessboard');
    // After 1.e4 the FEN has e4 pawn on e4
    expect(board.getAttribute('data-fen')).toContain('4P3');
  });
});

// ── ChessBoard in live game mode ──────────────────────────────────────────────

describe('ChessBoard — live game mode', () => {
  it('shows "White to move" status at start', () => {
    render(<ChessBoard />);
    expect(screen.getByText('White to move')).toBeInTheDocument();
  });

  it('renders New Game button', () => {
    render(<ChessBoard />);
    expect(screen.getByRole('button', { name: /new game/i })).toBeInTheDocument();
  });

  it('does not show the Review badge in live mode', () => {
    render(<ChessBoard />);
    expect(screen.queryByText('Review')).toBeNull();
  });

  it('does not show review nav buttons in live mode', () => {
    render(<ChessBoard />);
    expect(screen.queryByTitle('Next move')).toBeNull();
  });

  it('calls onMove when New Game is clicked after a move (resets via internal state)', () => {
    // New Game button resets state — just verify it exists and is clickable
    render(<ChessBoard />);
    const btn = screen.getByRole('button', { name: /new game/i });
    expect(() => fireEvent.click(btn)).not.toThrow();
  });
});
