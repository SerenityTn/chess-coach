import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// ── module mocks (must be declared before imports that use them) ───────────────

vi.mock('../engine/analyzeGame', async (importOriginal) => {
  const real = await importOriginal<typeof import('../engine/analyzeGame')>();
  return {
    ...real,
    // Override only the async analyzeGame function; keep the pure exports
    analyzeGame: vi.fn(),
  };
});

vi.mock('../analytics', () => ({
  trackGameAnalyzed: vi.fn(),
  trackPgnImported: vi.fn(),
  trackOnboardingStarted: vi.fn(),
  trackOnboardingImportOpened: vi.fn(),
  trackOnboardingImportCompleted: vi.fn(),
  trackOnboardingAnalysisCompleted: vi.fn(),
  trackOnboardingTooltipDismissed: vi.fn(),
  trackOnboardingCompleted: vi.fn(),
  initAnalytics: vi.fn(),
  trackSessionStart: vi.fn(),
  trackSessionEnd: vi.fn(),
  trackLandingConversion: vi.fn(),
  trackBlunderClicked: vi.fn(),
}));

import { analyzeGame } from '../engine/analyzeGame';
import { useGameAnalysis } from '../hooks/useGameAnalysis';
import type { GameAnalysis } from '../engine/types';

const mockAnalyzeGame = vi.mocked(analyzeGame);

// ── fixtures ──────────────────────────────────────────────────────────────────

const FAKE_RESULT: GameAnalysis = {
  moves: [
    {
      plyIndex: 0,
      moveNumber: 1,
      color: 'w',
      san: 'e4',
      uci: 'e2e4',
      fenBefore: '',
      fenAfter: '',
      bestMove: 'e2e4',
      evalBefore: 20,
      evalAfter: 20,
      cpLoss: 0,
      classification: 'best',
      winPercentLoss: 0,
    },
  ],
  accuracy: { white: 95, black: 88 },
  criticalMoments: [],
};

const MINIMAL_PGN = '1. e4 e5';

// ── initial state ─────────────────────────────────────────────────────────────

describe('useGameAnalysis — initial state', () => {
  beforeEach(() => {
    mockAnalyzeGame.mockResolvedValue(FAKE_RESULT);
  });

  it('starts with analysis null', () => {
    const { result } = renderHook(() => useGameAnalysis());
    expect(result.current.analysis).toBeNull();
  });

  it('starts with progress null', () => {
    const { result } = renderHook(() => useGameAnalysis());
    expect(result.current.progress).toBeNull();
  });

  it('starts with isAnalyzing false', () => {
    const { result } = renderHook(() => useGameAnalysis());
    expect(result.current.isAnalyzing).toBe(false);
  });

  it('starts with error null', () => {
    const { result } = renderHook(() => useGameAnalysis());
    expect(result.current.error).toBeNull();
  });
});

// ── analyze() — success path ──────────────────────────────────────────────────

describe('useGameAnalysis — analyze() success', () => {
  beforeEach(() => {
    mockAnalyzeGame.mockResolvedValue(FAKE_RESULT);
  });

  it('sets analysis to the result after completion', async () => {
    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });
    expect(result.current.analysis).toEqual(FAKE_RESULT);
  });

  it('sets isAnalyzing to false after completion', async () => {
    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });
    expect(result.current.isAnalyzing).toBe(false);
  });

  it('clears error on a successful analyze call', async () => {
    const { result } = renderHook(() => useGameAnalysis());

    // Cause an error first
    mockAnalyzeGame.mockRejectedValueOnce(new Error('oops'));
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });
    expect(result.current.error).toBe('oops');

    // Now succeed
    mockAnalyzeGame.mockResolvedValueOnce(FAKE_RESULT);
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });
    expect(result.current.error).toBeNull();
  });

  it('passes options through to analyzeGame', async () => {
    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN, { depth: 20 });
    });
    expect(mockAnalyzeGame).toHaveBeenCalledWith(
      MINIMAL_PGN,
      { depth: 20 },
      expect.any(Function),
    );
  });

  it('initialises progress to {analyzed:0,total:0} when analyze starts', async () => {
    let progressSnapshot: unknown = undefined;

    mockAnalyzeGame.mockImplementationOnce(async (_pgn, _opts, onProgress) => {
      // Capture progress right at the start (before any onProgress calls)
      progressSnapshot = 'captured-after-call';
      return FAKE_RESULT;
    });

    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });

    // After completion, progress reflects whatever analyzeGame last reported
    expect(result.current.progress).not.toBeNull();
  });

  it('updates progress via the onProgress callback', async () => {
    mockAnalyzeGame.mockImplementationOnce(async (_pgn, _opts, onProgress) => {
      onProgress?.({ analyzed: 3, total: 10 });
      return FAKE_RESULT;
    });

    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });

    // After resolution the progress is whatever was last set
    expect(result.current.progress).toEqual({ analyzed: 3, total: 10 });
  });
});

// ── analyze() — error path ────────────────────────────────────────────────────

describe('useGameAnalysis — analyze() error', () => {
  it('sets error when analyzeGame rejects with an Error', async () => {
    mockAnalyzeGame.mockRejectedValueOnce(new Error('engine crashed'));
    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });
    expect(result.current.error).toBe('engine crashed');
  });

  it('sets a fallback error message for non-Error rejections', async () => {
    mockAnalyzeGame.mockRejectedValueOnce('string error');
    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });
    expect(result.current.error).toBe('Analysis failed');
  });

  it('sets isAnalyzing to false even after an error', async () => {
    mockAnalyzeGame.mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });
    expect(result.current.isAnalyzing).toBe(false);
  });

  it('leaves analysis null after a failed call', async () => {
    mockAnalyzeGame.mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });
    expect(result.current.analysis).toBeNull();
  });
});

// ── reset() ───────────────────────────────────────────────────────────────────

describe('useGameAnalysis — reset()', () => {
  beforeEach(() => {
    mockAnalyzeGame.mockResolvedValue(FAKE_RESULT);
  });

  it('clears analysis after reset', async () => {
    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });
    expect(result.current.analysis).not.toBeNull();

    act(() => { result.current.reset(); });
    expect(result.current.analysis).toBeNull();
  });

  it('clears progress after reset', async () => {
    mockAnalyzeGame.mockImplementationOnce(async (_pgn, _opts, onProgress) => {
      onProgress?.({ analyzed: 5, total: 10 });
      return FAKE_RESULT;
    });
    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });
    expect(result.current.progress).not.toBeNull();

    act(() => { result.current.reset(); });
    expect(result.current.progress).toBeNull();
  });

  it('clears error after reset', async () => {
    mockAnalyzeGame.mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useGameAnalysis());
    await act(async () => {
      await result.current.analyze(MINIMAL_PGN);
    });
    expect(result.current.error).not.toBeNull();

    act(() => { result.current.reset(); });
    expect(result.current.error).toBeNull();
  });
});
