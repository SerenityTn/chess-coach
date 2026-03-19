import { useState, useMemo, useEffect, useRef } from 'react';
import { Chess } from 'chess.js';
import { ChessBoard } from './components/ChessBoard';
import { MoveHistory } from './components/MoveHistory';
import { PgnImport } from './components/PgnImport';
import { OnboardingTooltip } from './components/OnboardingTooltip';
import { useGameAnalysis } from './hooks/useGameAnalysis';
import {
  trackPgnImported,
  trackOnboardingStarted,
  trackOnboardingImportOpened,
  trackOnboardingImportCompleted,
  trackOnboardingAnalysisCompleted,
  trackOnboardingTooltipDismissed,
  trackOnboardingCompleted,
} from './analytics';
import './App.css';

interface Move {
  san: string;
  fen: string;
}

type AppMode = 'play' | 'review';

const FIRST_VISIT_KEY = '__chess_coach_first_visit';
const TOOLTIP_SHOWN_KEY = '__chess_coach_tooltip_shown';

// Opera Game (Morphy vs Duke Karl, Paris 1858) — classic game with clear blunders
const SAMPLE_PGN = `[Event "Paris Opera"]
[White "Morphy"]
[Black "Duke Karl"]
[Result "1-0"]
1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8# 1-0`;

function App() {
  const [mode, setMode] = useState<AppMode>('play');
  const [moves, setMoves] = useState<Move[]>([]);
  const [showImport, setShowImport] = useState(false);
  const [reviewPgn, setReviewPgn] = useState<string | null>(null);
  const [reviewPlyIndex, setReviewPlyIndex] = useState(0);
  const [showSampleBanner, setShowSampleBanner] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const hasTriggeredTooltip = useRef(false);

  const { analysis, progress, isAnalyzing, analyze, reset } = useGameAnalysis();

  // Pre-load sample game on first visit
  useEffect(() => {
    const isFirstVisit = !localStorage.getItem(FIRST_VISIT_KEY);
    if (isFirstVisit) {
      localStorage.setItem(FIRST_VISIT_KEY, '1');
      trackOnboardingStarted();
      setReviewPgn(SAMPLE_PGN);
      setReviewPlyIndex(0);
      setMode('review');
      setShowSampleBanner(true);
      analyze(SAMPLE_PGN);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Show one-time tooltip after first analysis completes
  useEffect(() => {
    if (!isAnalyzing && analysis && !hasTriggeredTooltip.current) {
      hasTriggeredTooltip.current = true;
      trackOnboardingAnalysisCompleted({
        blunderCount: analysis.criticalMoments.filter((m) => m.classification === 'blunder').length,
        mistakeCount: analysis.criticalMoments.filter((m) => m.classification === 'mistake').length,
      });
      const tooltipShown = localStorage.getItem(TOOLTIP_SHOWN_KEY);
      if (!tooltipShown) {
        setShowTooltip(true);
      }
    }
  }, [isAnalyzing, analysis]);

  function handleMove(move: { from: string; to: string; san: string; fen: string }) {
    setMoves((prev) => [...prev, { san: move.san, fen: move.fen }]);
  }

  function handleImport(pgn: string, source: 'paste' | 'file' | 'lichess' = 'paste') {
    const chess = new Chess();
    try { chess.loadPgn(pgn); } catch { /* ignore */ }
    trackPgnImported(source, chess.history().length);
    trackOnboardingImportCompleted(source);
    if (showSampleBanner) {
      trackOnboardingCompleted();
    }
    reset();
    hasTriggeredTooltip.current = false;
    setReviewPgn(pgn);
    setReviewPlyIndex(0);
    setMode('review');
    setShowImport(false);
    setShowSampleBanner(false);
    analyze(pgn);
  }

  function handleOpenImport() {
    trackOnboardingImportOpened();
    setShowImport(true);
  }

  function handleTryExample() {
    reset();
    hasTriggeredTooltip.current = false;
    setReviewPgn(SAMPLE_PGN);
    setReviewPlyIndex(0);
    setMode('review');
    setShowSampleBanner(true);
    analyze(SAMPLE_PGN);
  }

  function exitReview() {
    setMode('play');
    setReviewPgn(null);
    setMoves([]);
    setShowSampleBanner(false);
    reset();
  }

  function handleDismissTooltip() {
    localStorage.setItem(TOOLTIP_SHOWN_KEY, '1');
    trackOnboardingTooltipDismissed();
    setShowTooltip(false);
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
          <button className="import-btn" onClick={handleOpenImport}>
            Import Game
          </button>
        </div>
      </header>

      {showSampleBanner && (
        <div className="sample-banner">
          <span>
            This is the Opera Game (Morphy, 1858) — a classic with instructive blunders.
          </span>
          <button className="sample-banner-import" onClick={handleOpenImport}>
            Import your own game
          </button>
          <button className="sample-banner-close" onClick={() => setShowSampleBanner(false)}>
            ✕
          </button>
        </div>
      )}

      <main className="app-main">
        <ChessBoard
          onMove={handleMove}
          reviewPgn={mode === 'review' ? reviewPgn : null}
          onReviewPositionChange={(_move, plyIndex) => setReviewPlyIndex(plyIndex)}
        />
        {mode === 'review' ? (
          <MoveHistory
            moves={parsedReviewMoves}
            highlightPlyIndex={reviewPlyIndex}
            analysis={analysis}
            isAnalyzing={isAnalyzing}
            progress={progress}
          />
        ) : (
          <MoveHistory moves={moves} onTryExample={handleTryExample} />
        )}
      </main>

      {showImport && (
        <PgnImport onImport={handleImport} onClose={() => setShowImport(false)} />
      )}

      {showTooltip && <OnboardingTooltip onDismiss={handleDismissTooltip} />}
    </div>
  );
}

export default App;
