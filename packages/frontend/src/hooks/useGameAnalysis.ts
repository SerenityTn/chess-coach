import { useState, useCallback } from 'react';
import { analyzeGame } from '../engine/analyzeGame';
import { trackGameAnalyzed } from '../analytics';
import type {
  GameAnalysis,
  AnalysisOptions,
  AnalysisProgress,
} from '../engine/types';

interface UseGameAnalysisResult {
  analysis: GameAnalysis | null;
  progress: AnalysisProgress | null;
  isAnalyzing: boolean;
  error: string | null;
  analyze: (pgn: string, options?: AnalysisOptions) => Promise<void>;
  reset: () => void;
}

export function useGameAnalysis(): UseGameAnalysisResult {
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null);
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyze = useCallback(
    async (pgn: string, options?: AnalysisOptions) => {
      setIsAnalyzing(true);
      setError(null);
      setAnalysis(null);
      setProgress({ analyzed: 0, total: 0 });
      try {
        const result = await analyzeGame(pgn, options, setProgress);
        setAnalysis(result);
        trackGameAnalyzed({
          moveCount: result.moves.length,
          whiteAccuracy: result.accuracy.white,
          blackAccuracy: result.accuracy.black,
          blunderCount: result.criticalMoments.filter((m) => m.classification === 'blunder').length,
          mistakeCount: result.criticalMoments.filter((m) => m.classification === 'mistake').length,
          depth: options?.depth,
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Analysis failed');
      } finally {
        setIsAnalyzing(false);
      }
    },
    [],
  );

  const reset = useCallback(() => {
    setAnalysis(null);
    setProgress(null);
    setError(null);
  }, []);

  return { analysis, progress, isAnalyzing, error, analyze, reset };
}
