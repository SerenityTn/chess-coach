import { useState } from 'react';
import { ChessBoard } from './components/ChessBoard';
import { MoveHistory } from './components/MoveHistory';
import './App.css';

interface Move {
  san: string;
  fen: string;
}

function App() {
  const [moves, setMoves] = useState<Move[]>([]);

  function handleMove(move: { from: string; to: string; san: string; fen: string }) {
    setMoves((prev) => [...prev, { san: move.san, fen: move.fen }]);
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Chess Coach</h1>
        <p>Your personal chess game analysis tool</p>
      </header>
      <main className="app-main">
        <ChessBoard onMove={handleMove} />
        <MoveHistory moves={moves} />
      </main>
    </div>
  );
}

export default App;
