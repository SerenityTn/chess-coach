import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { MoveHistory } from '../components/MoveHistory';
import type { GameAnalysis } from '../engine/types';

// ── fixtures ──────────────────────────────────────────────────────────────────

const TWO_MOVES = [
  { san: 'e4', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1' },
  { san: 'e5', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2' },
];

const FOUR_MOVES = [
  ...TWO_MOVES,
  { san: 'Nf3', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2' },
  { san: 'Nc6', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3' },
];

function makeAnalysis(overrides: Partial<GameAnalysis> = {}): GameAnalysis {
  return {
    moves: [
      { plyIndex: 0, moveNumber: 1, color: 'w', san: 'e4', uci: 'e2e4', fenBefore: '', fenAfter: '', bestMove: 'e2e4', evalBefore: 20, evalAfter: 20, cpLoss: 0, classification: 'best', winPercentLoss: 0 },
      { plyIndex: 1, moveNumber: 1, color: 'b', san: 'e5', uci: 'e7e5', fenBefore: '', fenAfter: '', bestMove: 'e7e5', evalBefore: 20, evalAfter: 20, cpLoss: 0, classification: 'best', winPercentLoss: 0 },
    ],
    accuracy: { white: 92.5, black: 88.0 },
    criticalMoments: [],
    ...overrides,
  };
}

// ── empty state ───────────────────────────────────────────────────────────────

describe('MoveHistory — empty state', () => {
  it('shows import prompt when moves array is empty', () => {
    render(<MoveHistory moves={[]} />);
    expect(screen.getByText(/import a game/i)).toBeInTheDocument();
  });

  it('shows "Try Example" button when onTryExample is provided', () => {
    render(<MoveHistory moves={[]} onTryExample={vi.fn()} />);
    expect(screen.getByRole('button', { name: /try example/i })).toBeInTheDocument();
  });

  it('does not show "Try Example" button when onTryExample is absent', () => {
    render(<MoveHistory moves={[]} />);
    expect(screen.queryByRole('button', { name: /try example/i })).toBeNull();
  });

  it('calls onTryExample when the button is clicked', () => {
    const onTryExample = vi.fn();
    render(<MoveHistory moves={[]} onTryExample={onTryExample} />);
    fireEvent.click(screen.getByRole('button', { name: /try example/i }));
    expect(onTryExample).toHaveBeenCalledTimes(1);
  });
});

// ── move table rendering ───────────────────────────────────────────────────────

describe('MoveHistory — move table', () => {
  it('renders move numbers starting at 1', () => {
    render(<MoveHistory moves={TWO_MOVES} />);
    expect(screen.getByText('1.')).toBeInTheDocument();
  });

  it('renders white and black moves in the same row', () => {
    render(<MoveHistory moves={TWO_MOVES} />);
    const rows = screen.getAllByRole('row');
    // rows[0] = thead, rows[1] = first data row
    const firstDataRow = rows[1];
    expect(within(firstDataRow).getByText('e4')).toBeInTheDocument();
    expect(within(firstDataRow).getByText('e5')).toBeInTheDocument();
  });

  it('renders two rows for four moves', () => {
    render(<MoveHistory moves={FOUR_MOVES} />);
    const rows = screen.getAllByRole('row');
    // 1 header + 2 data rows
    expect(rows).toHaveLength(3);
  });

  it('leaves black cell empty when game ends on white move', () => {
    const oddMoves = [TWO_MOVES[0]]; // only e4
    render(<MoveHistory moves={oddMoves} />);
    const rows = screen.getAllByRole('row');
    const cells = within(rows[1]).getAllByRole('cell');
    expect(cells[2].textContent).toBe(''); // black cell empty
  });
});

// ── active move highlighting ──────────────────────────────────────────────────

describe('MoveHistory — active move highlighting', () => {
  it('applies move-active class to the highlighted white move', () => {
    const { container } = render(
      <MoveHistory moves={TWO_MOVES} highlightPlyIndex={1} />,
    );
    const activeCells = container.querySelectorAll('.move-active');
    expect(activeCells).toHaveLength(1);
    expect(activeCells[0].textContent).toContain('e4');
  });

  it('applies move-active class to the highlighted black move', () => {
    const { container } = render(
      <MoveHistory moves={TWO_MOVES} highlightPlyIndex={2} />,
    );
    const activeCells = container.querySelectorAll('.move-active');
    expect(activeCells).toHaveLength(1);
    expect(activeCells[0].textContent).toContain('e5');
  });

  it('applies no move-active class when highlightPlyIndex is 0 (start position)', () => {
    const { container } = render(
      <MoveHistory moves={TWO_MOVES} highlightPlyIndex={0} />,
    );
    expect(container.querySelectorAll('.move-active')).toHaveLength(0);
  });
});

// ── analysis badges ───────────────────────────────────────────────────────────

describe('MoveHistory — analysis badges', () => {
  it('shows ?? badge for a blunder move', () => {
    const analysis = makeAnalysis({
      moves: [
        { plyIndex: 0, moveNumber: 1, color: 'w', san: 'e4', uci: 'e2e4', fenBefore: '', fenAfter: '', bestMove: 'e2e4', evalBefore: 300, evalAfter: -100, cpLoss: 400, classification: 'blunder', winPercentLoss: 20 },
        { plyIndex: 1, moveNumber: 1, color: 'b', san: 'e5', uci: 'e7e5', fenBefore: '', fenAfter: '', bestMove: 'e7e5', evalBefore: 0, evalAfter: 0, cpLoss: 0, classification: 'best', winPercentLoss: 0 },
      ],
      accuracy: { white: 40, black: 95 },
      criticalMoments: [],
    });
    render(<MoveHistory moves={TWO_MOVES} analysis={analysis} />);
    expect(screen.getByText('??')).toBeInTheDocument();
  });

  it('shows ? badge for a mistake move', () => {
    const analysis = makeAnalysis({
      moves: [
        { plyIndex: 0, moveNumber: 1, color: 'w', san: 'e4', uci: 'e2e4', fenBefore: '', fenAfter: '', bestMove: 'e2e4', evalBefore: 150, evalAfter: -10, cpLoss: 160, classification: 'mistake', winPercentLoss: 8 },
        { plyIndex: 1, moveNumber: 1, color: 'b', san: 'e5', uci: 'e7e5', fenBefore: '', fenAfter: '', bestMove: 'e7e5', evalBefore: 0, evalAfter: 0, cpLoss: 0, classification: 'best', winPercentLoss: 0 },
      ],
      accuracy: { white: 70, black: 95 },
      criticalMoments: [],
    });
    render(<MoveHistory moves={TWO_MOVES} analysis={analysis} />);
    expect(screen.getByText('?')).toBeInTheDocument();
  });

  it('shows ?! badge for an inaccuracy move', () => {
    const analysis = makeAnalysis({
      moves: [
        { plyIndex: 0, moveNumber: 1, color: 'w', san: 'e4', uci: 'e2e4', fenBefore: '', fenAfter: '', bestMove: 'e2e4', evalBefore: 60, evalAfter: 0, cpLoss: 60, classification: 'inaccuracy', winPercentLoss: 3 },
        { plyIndex: 1, moveNumber: 1, color: 'b', san: 'e5', uci: 'e7e5', fenBefore: '', fenAfter: '', bestMove: 'e7e5', evalBefore: 0, evalAfter: 0, cpLoss: 0, classification: 'best', winPercentLoss: 0 },
      ],
      accuracy: { white: 85, black: 95 },
      criticalMoments: [],
    });
    render(<MoveHistory moves={TWO_MOVES} analysis={analysis} />);
    expect(screen.getByText('?!')).toBeInTheDocument();
  });

  it('shows no badge for best/good moves', () => {
    const analysis = makeAnalysis();
    render(<MoveHistory moves={TWO_MOVES} analysis={analysis} />);
    expect(screen.queryByText('??')).toBeNull();
    expect(screen.queryByText('?')).toBeNull();
    expect(screen.queryByText('?!')).toBeNull();
  });
});

// ── analysis summary bar ──────────────────────────────────────────────────────

describe('MoveHistory — analysis summary', () => {
  it('shows white and black accuracy when analysis is provided', () => {
    render(<MoveHistory moves={TWO_MOVES} analysis={makeAnalysis()} />);
    expect(screen.getByText(/white 92\.5%/i)).toBeInTheDocument();
    expect(screen.getByText(/black 88%/i)).toBeInTheDocument();
  });

  it('does not show accuracy while analysis is still running', () => {
    render(
      <MoveHistory
        moves={TWO_MOVES}
        analysis={makeAnalysis()}
        isAnalyzing={true}
        progress={{ analyzed: 3, total: 10 }}
      />,
    );
    expect(screen.queryByText(/white 92\.5%/i)).toBeNull();
  });

  it('shows blunder count badge when blunders exist', () => {
    const blunderMove = { plyIndex: 0, moveNumber: 1, color: 'w' as const, san: 'e4', uci: 'e2e4', fenBefore: '', fenAfter: '', bestMove: 'e2e4', evalBefore: 0, evalAfter: 0, cpLoss: 400, classification: 'blunder' as const, winPercentLoss: 20 };
    const analysis = makeAnalysis({
      moves: [blunderMove, { ...blunderMove, plyIndex: 1, color: 'b', classification: 'best', cpLoss: 0 }],
      criticalMoments: [blunderMove],
    });
    render(<MoveHistory moves={TWO_MOVES} analysis={analysis} />);
    expect(screen.getByText(/1 blunder/i)).toBeInTheDocument();
  });

  it('uses plural "blunders" for count > 1', () => {
    const makeBlunder = (plyIndex: number, color: 'w' | 'b') => ({
      plyIndex, moveNumber: 1, color, san: 'e4', uci: 'e2e4', fenBefore: '', fenAfter: '', bestMove: 'e2e4', evalBefore: 0, evalAfter: 0, cpLoss: 400, classification: 'blunder' as const, winPercentLoss: 20,
    });
    const blunders = [makeBlunder(0, 'w'), makeBlunder(1, 'b')];
    const analysis = makeAnalysis({ moves: blunders, criticalMoments: blunders });
    render(<MoveHistory moves={TWO_MOVES} analysis={analysis} />);
    expect(screen.getByText(/2 blunders/i)).toBeInTheDocument();
  });

  it('does not show blunder badge when count is 0', () => {
    render(<MoveHistory moves={TWO_MOVES} analysis={makeAnalysis()} />);
    expect(screen.queryByText(/blunder/i)).toBeNull();
  });
});

// ── progress bar ──────────────────────────────────────────────────────────────

describe('MoveHistory — analysis progress bar', () => {
  it('shows progress label while analyzing', () => {
    render(
      <MoveHistory
        moves={TWO_MOVES}
        isAnalyzing={true}
        progress={{ analyzed: 5, total: 20 }}
      />,
    );
    expect(screen.getByText(/analyzing/i)).toBeInTheDocument();
    expect(screen.getByText(/5\/20/)).toBeInTheDocument();
  });

  it('hides progress bar when not analyzing', () => {
    render(<MoveHistory moves={TWO_MOVES} isAnalyzing={false} />);
    expect(screen.queryByText(/analyzing/i)).toBeNull();
  });

  it('does not show analyzed/total when total is 0', () => {
    render(
      <MoveHistory
        moves={TWO_MOVES}
        isAnalyzing={true}
        progress={{ analyzed: 0, total: 0 }}
      />,
    );
    expect(screen.queryByText(/0\/0/)).toBeNull();
    expect(screen.getByText(/analyzing/i)).toBeInTheDocument();
  });
});
