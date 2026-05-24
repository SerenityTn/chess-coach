import { useState, useCallback, useEffect } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess, Square } from 'chess.js';

interface Move {
  san: string;
  fen: string;
}

interface ChessBoardProps {
  onMove?: (move: { from: string; to: string; san: string; fen: string }) => void;
  initialFen?: string;
  /** When provided, the board enters review mode (read-only navigation). */
  reviewPgn?: string | null;
  onReviewPositionChange?: (move: Move | null, plyIndex: number) => void;
}

// ─── Review mode ────────────────────────────────────────────────────────────

interface ReviewState {
  fens: string[];
  sans: string[];
  plyIndex: number; // 0 = starting position
}

export function buildReviewState(pgn: string): ReviewState | null {
  try {
    const chess = new Chess();
    chess.loadPgn(pgn.trim());
    const history = chess.history({ verbose: true });
    if (history.length === 0) return null;
    const fens: string[] = [history[0].before];
    const sans: string[] = [];
    for (const m of history) {
      fens.push(m.after);
      sans.push(m.san);
    }
    return { fens, sans, plyIndex: 0 };
  } catch {
    return null;
  }
}

function ReviewControls({
  state,
  onChange,
}: {
  state: ReviewState;
  onChange: (plyIndex: number) => void;
}) {
  const { plyIndex, fens, sans } = state;
  const total = fens.length - 1; // total moves

  const moveLabel = plyIndex === 0 ? 'Start' : `Move ${Math.ceil(plyIndex / 2)} ${plyIndex % 2 === 1 ? '(White)' : '(Black)'} — ${sans[plyIndex - 1]}`;

  return (
    <div className="review-controls">
      <div className="review-move-label">{moveLabel}</div>
      <div className="review-nav-btns">
        <button
          className="review-btn"
          title="Go to start"
          disabled={plyIndex === 0}
          onClick={() => onChange(0)}
        >
          ⏮
        </button>
        <button
          className="review-btn"
          title="Previous move"
          disabled={plyIndex === 0}
          onClick={() => onChange(plyIndex - 1)}
        >
          ◀
        </button>
        <button
          className="review-btn"
          title="Next move"
          disabled={plyIndex === total}
          onClick={() => onChange(plyIndex + 1)}
        >
          ▶
        </button>
        <button
          className="review-btn"
          title="Go to end"
          disabled={plyIndex === total}
          onClick={() => onChange(total)}
        >
          ⏭
        </button>
      </div>
      <div className="review-progress">
        {plyIndex} / {total}
      </div>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

export function ChessBoard({ onMove, initialFen, reviewPgn, onReviewPositionChange }: ChessBoardProps) {
  // Live game state
  const [game, setGame] = useState(() => {
    const g = new Chess();
    if (initialFen) g.load(initialFen);
    return g;
  });
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalMoveTargets, setLegalMoveTargets] = useState<Square[]>([]);

  // Review mode state
  const [reviewState, setReviewState] = useState<ReviewState | null>(() =>
    reviewPgn ? buildReviewState(reviewPgn) : null,
  );

  useEffect(() => {
    if (reviewPgn) {
      const rs = buildReviewState(reviewPgn);
      setReviewState(rs);
    } else {
      setReviewState(null);
    }
  }, [reviewPgn]);

  // Notify parent when review position changes
  useEffect(() => {
    if (!reviewState || !onReviewPositionChange) return;
    const { plyIndex, fens, sans } = reviewState;
    if (plyIndex === 0) {
      onReviewPositionChange(null, 0);
    } else {
      onReviewPositionChange({ san: sans[plyIndex - 1], fen: fens[plyIndex] }, plyIndex);
    }
  }, [reviewState, onReviewPositionChange]);

  function handleReviewNav(plyIndex: number) {
    setReviewState((prev) => prev ? { ...prev, plyIndex } : prev);
  }

  const getLegalMovesFrom = useCallback(
    (square: Square): Square[] => {
      return game
        .moves({ square, verbose: true })
        .map((m) => m.to as Square);
    },
    [game],
  );

  // ─── Review mode rendering ───────────────────────────────────────────────
  if (reviewState) {
    const fen = reviewState.fens[reviewState.plyIndex];
    const lastMoveSan = reviewState.plyIndex > 0 ? reviewState.sans[reviewState.plyIndex - 1] : null;

    // Highlight last move squares (if we can derive from, to from the PGN history)
    // We parse again to get the verbose move for highlighting
    let lastMoveSquares: Record<string, React.CSSProperties> = {};
    if (reviewState.plyIndex > 0) {
      try {
        const chess = new Chess(reviewState.fens[reviewState.plyIndex - 1]);
        const moves = chess.moves({ verbose: true });
        const matched = moves.find((m) => m.san === lastMoveSan);
        if (matched) {
          lastMoveSquares = {
            [matched.from]: { background: 'rgba(255, 213, 0, 0.35)' },
            [matched.to]: { background: 'rgba(255, 213, 0, 0.55)' },
          };
        }
      } catch {
        // ignore
      }
    }

    const statusChess = new Chess(fen);
    const turn = statusChess.turn() === 'w' ? 'White' : 'Black';
    let status = `${turn} to move`;
    if (statusChess.isCheckmate()) status = `Checkmate — ${turn === 'White' ? 'Black' : 'White'} wins`;
    else if (statusChess.isStalemate()) status = 'Draw by stalemate';
    else if (statusChess.isDraw()) status = 'Draw';
    else if (statusChess.isCheck()) status = `${turn} to move (in check)`;

    return (
      <div className="chess-board-container">
        <div className="board-status review-status">
          <span className="review-badge">Review</span>
          {status}
        </div>
        <div className="board-wrapper">
          <Chessboard
            id="chess-coach-board"
            position={fen}
            arePiecesDraggable={false}
            customSquareStyles={lastMoveSquares}
            boardWidth={480}
          />
        </div>
        <ReviewControls state={reviewState} onChange={handleReviewNav} />
      </div>
    );
  }

  // ─── Live game rendering ─────────────────────────────────────────────────

  const fen = game.fen();
  const turn = game.turn() === 'w' ? 'White' : 'Black';
  const isGameOver = game.isGameOver();

  const gameStatus = (): string => {
    if (game.isCheckmate()) return `Checkmate — ${turn === 'White' ? 'Black' : 'White'} wins`;
    if (game.isDraw()) {
      if (game.isStalemate()) return 'Draw by stalemate';
      if (game.isThreefoldRepetition()) return 'Draw by threefold repetition';
      if (game.isInsufficientMaterial()) return 'Draw by insufficient material';
      return 'Draw';
    }
    if (game.isCheck()) return `${turn} to move (in check)`;
    return `${turn} to move`;
  };

  function onSquareClick(square: Square) {
    if (isGameOver) return;

    if (selectedSquare) {
      if (legalMoveTargets.includes(square)) {
        makeMove(selectedSquare, square);
        return;
      }
      setSelectedSquare(null);
      setLegalMoveTargets([]);
    }

    const piece = game.get(square);
    if (piece && piece.color === game.turn()) {
      setSelectedSquare(square);
      setLegalMoveTargets(getLegalMovesFrom(square));
    }
  }

  function onPieceDrop(sourceSquare: Square, targetSquare: Square): boolean {
    if (isGameOver) return false;
    return makeMove(sourceSquare, targetSquare);
  }

  function makeMove(from: Square, to: Square): boolean {
    const gameCopy = new Chess(game.fen());
    let result;
    try {
      result = gameCopy.move({ from, to, promotion: 'q' });
    } catch {
      result = null;
    }
    if (!result) return false;

    setGame(gameCopy);
    setSelectedSquare(null);
    setLegalMoveTargets([]);
    onMove?.({ from, to, san: result.san, fen: gameCopy.fen() });
    return true;
  }

  function resetGame() {
    setGame(new Chess());
    setSelectedSquare(null);
    setLegalMoveTargets([]);
  }

  const customSquareStyles: Record<string, React.CSSProperties> = {};
  if (selectedSquare) {
    customSquareStyles[selectedSquare] = { background: 'rgba(255, 213, 0, 0.5)' };
  }
  for (const sq of legalMoveTargets) {
    const piece = game.get(sq);
    customSquareStyles[sq] = piece
      ? { background: 'radial-gradient(transparent 60%, rgba(20, 85, 0, 0.35) 60%)' }
      : { background: 'radial-gradient(rgba(20, 85, 0, 0.35) 25%, transparent 25%)' };
  }

  return (
    <div className="chess-board-container">
      <div className="board-status">{gameStatus()}</div>
      <div className="board-wrapper">
        <Chessboard
          id="chess-coach-board"
          position={fen}
          onSquareClick={onSquareClick}
          onPieceDrop={onPieceDrop}
          customSquareStyles={customSquareStyles}
          arePiecesDraggable={!isGameOver}
          boardWidth={480}
        />
      </div>
      <button className="reset-btn" onClick={resetGame}>
        New Game
      </button>
    </div>
  );
}
