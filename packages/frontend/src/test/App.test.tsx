import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';

// ── module mocks ──────────────────────────────────────────────────────────────
// Must use factory functions so the real module code (and its import chain
// including react-chessboard / stockfish WASM) is never executed.

vi.mock('../hooks/useGameAnalysis', () => ({
  useGameAnalysis: vi.fn(),
}));

vi.mock('../components/ChessBoard', () => ({
  ChessBoard: ({ reviewPgn }: { reviewPgn?: string | null }) => (
    <div data-testid="chess-board" data-review-pgn={reviewPgn ?? ''} />
  ),
  buildReviewState: vi.fn(),
}));

vi.mock('../components/MoveHistory', () => ({
  MoveHistory: ({ onTryExample }: { onTryExample?: () => void }) => (
    <div data-testid="move-history">
      {onTryExample && (
        <button onClick={onTryExample}>Try Example</button>
      )}
    </div>
  ),
}));

vi.mock('../components/PgnImport', () => ({
  PgnImport: ({
    onImport,
    onClose,
  }: {
    onImport: (pgn: string, source: string) => void;
    onClose: () => void;
  }) => (
    <div data-testid="pgn-import">
      <button onClick={() => onImport('1. e4 e5 2. Nf3 Nc6', 'paste')}>
        Mock Import
      </button>
      <button onClick={onClose}>Mock Close</button>
    </div>
  ),
}));

vi.mock('../components/OnboardingTooltip', () => ({
  OnboardingTooltip: ({ onDismiss }: { onDismiss: () => void }) => (
    <div data-testid="onboarding-tooltip">
      <button onClick={onDismiss}>Got it!</button>
    </div>
  ),
}));

vi.mock('../analytics', () => ({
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

import { useGameAnalysis } from '../hooks/useGameAnalysis';
import App from '../App';
import type { GameAnalysis } from '../engine/types';

const mockUseGameAnalysis = vi.mocked(useGameAnalysis);

// ── helpers ───────────────────────────────────────────────────────────────────

const FIRST_VISIT_KEY = '__chess_coach_first_visit';
const TOOLTIP_SHOWN_KEY = '__chess_coach_tooltip_shown';

const FAKE_ANALYSIS: GameAnalysis = {
  moves: [
    {
      plyIndex: 0, moveNumber: 1, color: 'w', san: 'e4', uci: 'e2e4',
      fenBefore: '', fenAfter: '', bestMove: 'e2e4',
      evalBefore: 20, evalAfter: 20, cpLoss: 0, classification: 'best', winPercentLoss: 0,
    },
  ],
  accuracy: { white: 95, black: 88 },
  criticalMoments: [],
};

function defaultHookState(overrides: Partial<ReturnType<typeof useGameAnalysis>> = {}) {
  return {
    analysis: null,
    progress: null,
    isAnalyzing: false,
    error: null,
    analyze: vi.fn().mockResolvedValue(undefined),
    reset: vi.fn(),
    ...overrides,
  } as ReturnType<typeof useGameAnalysis>;
}

function renderApp() {
  return render(<App />);
}

// ── setup / teardown ──────────────────────────────────────────────────────────

function clearTestStorage() {
  localStorage.removeItem(FIRST_VISIT_KEY);
  localStorage.removeItem(TOOLTIP_SHOWN_KEY);
}

beforeEach(() => {
  clearTestStorage();
  mockUseGameAnalysis.mockReturnValue(defaultHookState());
});

afterEach(() => {
  clearTestStorage();
  vi.clearAllMocks();
});

// ── header ────────────────────────────────────────────────────────────────────

describe('App — header', () => {
  it('renders the Chess Coach heading', () => {
    renderApp();
    expect(screen.getByRole('heading', { name: /chess coach/i })).toBeInTheDocument();
  });

  it('renders the Import Game button', () => {
    renderApp();
    expect(screen.getByRole('button', { name: /import game/i })).toBeInTheDocument();
  });

  it('does not show the ← New Game button in play mode', () => {
    // Set return-visit flag before render so the first-visit effect does not fire
    localStorage.setItem(FIRST_VISIT_KEY, '1');
    renderApp();
    expect(screen.queryByRole('button', { name: /← new game/i })).toBeNull();
  });
});

// ── onboarding: first visit ───────────────────────────────────────────────────

describe('App — first visit onboarding', () => {
  it('shows the sample banner on first visit', () => {
    renderApp();
    expect(screen.getByText(/opera game/i)).toBeInTheDocument();
  });

  it('calls analyze with the sample PGN on first visit', () => {
    const analyze = vi.fn().mockResolvedValue(undefined);
    mockUseGameAnalysis.mockReturnValue(defaultHookState({ analyze }));
    renderApp();
    expect(analyze).toHaveBeenCalledWith(expect.stringContaining('Morphy'));
  });

  it('sets the FIRST_VISIT_KEY in localStorage on first visit', () => {
    renderApp();
    expect(localStorage.getItem(FIRST_VISIT_KEY)).toBe('1');
  });

  it('puts the board into review mode on first visit', () => {
    renderApp();
    // In review mode the ← New Game button is visible
    expect(screen.getByRole('button', { name: /new game/i })).toBeInTheDocument();
  });
});

// ── onboarding: return visit ──────────────────────────────────────────────────

describe('App — return visit', () => {
  beforeEach(() => {
    localStorage.setItem(FIRST_VISIT_KEY, '1');
  });

  it('does not show sample banner on return visit', () => {
    renderApp();
    expect(screen.queryByText(/opera game/i)).toBeNull();
  });

  it('does not call analyze on return visit', () => {
    const analyze = vi.fn().mockResolvedValue(undefined);
    mockUseGameAnalysis.mockReturnValue(defaultHookState({ analyze }));
    renderApp();
    expect(analyze).not.toHaveBeenCalled();
  });

  it('starts in play mode on return visit (no ← New Game button)', () => {
    renderApp();
    expect(screen.queryByRole('button', { name: /← new game/i })).toBeNull();
  });
});

// ── sample banner interactions ────────────────────────────────────────────────

describe('App — sample banner', () => {
  it('dismisses the sample banner when ✕ is clicked', () => {
    renderApp();
    const closeBtn = screen.getByRole('button', { name: '✕' });
    fireEvent.click(closeBtn);
    expect(screen.queryByText(/opera game/i)).toBeNull();
  });

  it('opens import modal when "Import your own game" is clicked in the banner', () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: /import your own game/i }));
    expect(screen.getByTestId('pgn-import')).toBeInTheDocument();
  });
});

// ── import modal ──────────────────────────────────────────────────────────────

describe('App — import modal', () => {
  it('shows PgnImport when Import Game button is clicked', () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: /import game/i }));
    expect(screen.getByTestId('pgn-import')).toBeInTheDocument();
  });

  it('hides PgnImport when the modal is closed', () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: /import game/i }));
    fireEvent.click(screen.getByRole('button', { name: /mock close/i }));
    expect(screen.queryByTestId('pgn-import')).toBeNull();
  });

  it('exits import modal and enters review mode after a successful import', async () => {
    const analyze = vi.fn().mockResolvedValue(undefined);
    mockUseGameAnalysis.mockReturnValue(defaultHookState({ analyze }));
    renderApp();

    fireEvent.click(screen.getByRole('button', { name: /import game/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /mock import/i }));
    });

    expect(screen.queryByTestId('pgn-import')).toBeNull();
    // Review mode: ← New Game button visible
    expect(screen.getByRole('button', { name: /new game/i })).toBeInTheDocument();
  });

  it('calls analyze after import', async () => {
    const analyze = vi.fn().mockResolvedValue(undefined);
    mockUseGameAnalysis.mockReturnValue(defaultHookState({ analyze }));
    // Return visit so analyze isn't called from first-visit effect
    localStorage.setItem(FIRST_VISIT_KEY, '1');
    renderApp();

    fireEvent.click(screen.getByRole('button', { name: /import game/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /mock import/i }));
    });

    expect(analyze).toHaveBeenCalledWith('1. e4 e5 2. Nf3 Nc6');
  });

  it('calls reset before a new import', async () => {
    const reset = vi.fn();
    mockUseGameAnalysis.mockReturnValue(defaultHookState({ reset }));
    localStorage.setItem(FIRST_VISIT_KEY, '1');
    renderApp();

    fireEvent.click(screen.getByRole('button', { name: /import game/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /mock import/i }));
    });

    expect(reset).toHaveBeenCalled();
  });
});

// ── review mode exit ──────────────────────────────────────────────────────────

describe('App — exit review mode', () => {
  it('returns to play mode when ← New Game is clicked', () => {
    renderApp(); // first visit → review mode
    const exitBtn = screen.getByRole('button', { name: /new game/i });
    fireEvent.click(exitBtn);
    // In play mode the ← New Game button disappears
    expect(screen.queryByRole('button', { name: /new game/i })).toBeNull();
  });

  it('hides the sample banner when exiting review mode', () => {
    renderApp();
    expect(screen.getByText(/opera game/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /new game/i }));
    expect(screen.queryByText(/opera game/i)).toBeNull();
  });

  it('calls reset when exiting review mode', () => {
    const reset = vi.fn();
    mockUseGameAnalysis.mockReturnValue(defaultHookState({ reset }));
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: /new game/i }));
    expect(reset).toHaveBeenCalled();
  });
});

// ── "Try Example" shortcut ────────────────────────────────────────────────────

describe('App — Try Example', () => {
  beforeEach(() => {
    // Start in play mode (return visit) so MoveHistory shows the Try Example button
    localStorage.setItem(FIRST_VISIT_KEY, '1');
  });

  it('enters review mode when Try Example is clicked', async () => {
    renderApp();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /try example/i }));
    });
    expect(screen.getByRole('button', { name: /new game/i })).toBeInTheDocument();
  });

  it('calls analyze with the sample PGN when Try Example is clicked', async () => {
    const analyze = vi.fn().mockResolvedValue(undefined);
    mockUseGameAnalysis.mockReturnValue(defaultHookState({ analyze }));
    renderApp();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /try example/i }));
    });

    expect(analyze).toHaveBeenCalledWith(expect.stringContaining('Morphy'));
  });
});

// ── onboarding tooltip ────────────────────────────────────────────────────────

describe('App — onboarding tooltip', () => {
  it('shows the tooltip when analysis completes and tooltip has not been shown', () => {
    // analysis is available and not analyzing → tooltip effect fires
    mockUseGameAnalysis.mockReturnValue(
      defaultHookState({ analysis: FAKE_ANALYSIS, isAnalyzing: false }),
    );
    renderApp();
    expect(screen.getByTestId('onboarding-tooltip')).toBeInTheDocument();
  });

  it('does not show the tooltip when TOOLTIP_SHOWN_KEY is set', () => {
    localStorage.setItem(TOOLTIP_SHOWN_KEY, '1');
    mockUseGameAnalysis.mockReturnValue(
      defaultHookState({ analysis: FAKE_ANALYSIS, isAnalyzing: false }),
    );
    renderApp();
    expect(screen.queryByTestId('onboarding-tooltip')).toBeNull();
  });

  it('does not show the tooltip while analysis is still running', () => {
    mockUseGameAnalysis.mockReturnValue(
      defaultHookState({ isAnalyzing: true, analysis: null }),
    );
    renderApp();
    expect(screen.queryByTestId('onboarding-tooltip')).toBeNull();
  });

  it('dismisses the tooltip when "Got it!" is clicked', () => {
    mockUseGameAnalysis.mockReturnValue(
      defaultHookState({ analysis: FAKE_ANALYSIS, isAnalyzing: false }),
    );
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: /got it/i }));
    expect(screen.queryByTestId('onboarding-tooltip')).toBeNull();
  });

  it('sets TOOLTIP_SHOWN_KEY in localStorage after dismissing', () => {
    mockUseGameAnalysis.mockReturnValue(
      defaultHookState({ analysis: FAKE_ANALYSIS, isAnalyzing: false }),
    );
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: /got it/i }));
    expect(localStorage.getItem(TOOLTIP_SHOWN_KEY)).toBe('1');
  });

  it('does not show the tooltip a second time after dismissal', () => {
    mockUseGameAnalysis.mockReturnValue(
      defaultHookState({ analysis: FAKE_ANALYSIS, isAnalyzing: false }),
    );
    const { unmount } = renderApp();
    fireEvent.click(screen.getByRole('button', { name: /got it/i }));
    unmount();

    // Re-render a fresh App instance; TOOLTIP_SHOWN_KEY is now set
    renderApp();
    expect(screen.queryByTestId('onboarding-tooltip')).toBeNull();
  });
});
