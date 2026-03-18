import { useState, useCallback } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess, Square } from 'chess.js';

interface ChessBoardProps {
  onMove?: (move: { from: string; to: string; san: string; fen: string }) => void;
  initialFen?: string;
}

export function ChessBoard({ onMove, initialFen }: ChessBoardProps) {
  const [game, setGame] = useState(() => {
    const g = new Chess();
    if (initialFen) g.load(initialFen);
    return g;
  });
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalMoveTargets, setLegalMoveTargets] = useState<Square[]>([]);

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

  const getLegalMovesFrom = useCallback(
    (square: Square): Square[] => {
      return game
        .moves({ square, verbose: true })
        .map((m) => m.to as Square);
    },
    [game],
  );

  function onSquareClick(square: Square) {
    if (isGameOver) return;

    // If a square is already selected, try to move
    if (selectedSquare) {
      if (legalMoveTargets.includes(square)) {
        makeMove(selectedSquare, square);
        return;
      }
      // Deselect if clicking the same square or an invalid target
      setSelectedSquare(null);
      setLegalMoveTargets([]);
    }

    // Select a new square if it has a piece of the current player's color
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
      // Try promotion to queen automatically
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

  // Build square styles for highlights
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
