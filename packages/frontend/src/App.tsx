import { useState, useMemo } from 'react';
import { Chess } from 'chess.js';
import { ChessBoard } from './components/ChessBoard';
import { MoveHistory } from './components/MoveHistory';
import { PgnImport } from './components/PgnImport';
import { trackPgnImported } from './analytics';
import './App.css';

interface Move {
  san: string;
  fen: string;
}

type AppMode = 'play' | 'review';

function App() {
  const [mode, setMode] = useState<AppMode>('play');
  const [moves, setMoves] = useState<Move[]>([]);
  const [showImport, setShowImport] = useState(false);
  const [reviewPgn, setReviewPgn] = useState<string | null>(null);
  const [reviewPlyIndex, setReviewPlyIndex] = useState(0);

  function handleMove(move: { from: string; to: string; san: string; fen: string }) {
    setMoves((prev) => [...prev, { san: move.san, fen: move.fen }]);
  }

  function handleImport(pgn: string, source: 'paste' | 'file' | 'lichess' = 'paste') {
    const chess = new Chess();
    try { chess.loadPgn(pgn); } catch { /* ignore */ }
    trackPgnImported(source, chess.history().length);
    setReviewPgn(pgn);
    setReviewPlyIndex(0);
    setMode('review');
    setShowImport(false);
  }

  function exitReview() {
    setMode('play');
    setReviewPgn(null);
    setMoves([]);
  }

  const parsedReviewMoves: Move[] = useMemo(() => {
    if (!reviewPgn) return [];
    try {
      const chess = new Chess();
      chess.loadPgn(reviewPgn);
      return chess.history({ verbose: true }).map((m) => ({ san: m.san, fen: m.after }));
    } catch {
      return [];
    }
  }, [reviewPgn]);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Chess Coach</h1>
        <p>Your personal chess game analysis tool</p>
        <div className="app-header-actions">
          {mode === 'review' && (
            <button className="mode-btn" onClick={exitReview}>
              ← New Game
            </button>
          )}
          <button className="import-btn" onClick={() => setShowImport(true)}>
            Import Game
          </button>
        </div>
      </header>
      <main className="app-main">
        <ChessBoard
          onMove={handleMove}
          reviewPgn={mode === 'review' ? reviewPgn : null}
          onReviewPositionChange={(_move, plyIndex) => setReviewPlyIndex(plyIndex)}
        />
        {mode === 'review' ? (
          <MoveHistory moves={parsedReviewMoves} highlightPlyIndex={reviewPlyIndex} />
        ) : (
          <MoveHistory moves={moves} />
        )}
      </main>

      {showImport && (
        <PgnImport onImport={handleImport} onClose={() => setShowImport(false)} />
      )}
    </div>
  );
}

export default App;
