import { describe, it, expect } from 'vitest';
import { winPercent, calcAccuracy, classify } from '../engine/analyzeGame';

// ─── winPercent ───────────────────────────────────────────────────────────────

describe('winPercent', () => {
  it('returns 50 at evaluation 0 (equal position)', () => {
    expect(winPercent(0)).toBeCloseTo(50, 5);
  });

  it('returns > 50 for positive (white-favoured) evals', () => {
    expect(winPercent(100)).toBeGreaterThan(50);
    expect(winPercent(500)).toBeGreaterThan(50);
  });

  it('returns < 50 for negative (black-favoured) evals', () => {
    expect(winPercent(-100)).toBeLessThan(50);
    expect(winPercent(-500)).toBeLessThan(50);
  });

  it('is bounded within [0, 100]', () => {
    // At extreme evals the formula saturates to 0 or 100 — that is correct.
    expect(winPercent(9999)).toBeGreaterThanOrEqual(0);
    expect(winPercent(9999)).toBeLessThanOrEqual(100);
    expect(winPercent(-9999)).toBeGreaterThanOrEqual(0);
    expect(winPercent(-9999)).toBeLessThanOrEqual(100);
  });

  it('is symmetric around 50 for equal and opposite evals', () => {
    const posResult = winPercent(300);
    const negResult = winPercent(-300);
    expect(posResult + negResult).toBeCloseTo(100, 5);
  });

  it('increases monotonically with eval', () => {
    const evals = [-1000, -500, -100, 0, 100, 500, 1000];
    for (let i = 1; i < evals.length; i++) {
      expect(winPercent(evals[i])).toBeGreaterThan(winPercent(evals[i - 1]));
    }
  });

  // Regression: verify the large sentinel value used for forced mates
  it('handles mate sentinel values (±9999 cp)', () => {
    const mateScore = winPercent(9999);
    const matedScore = winPercent(-9999);
    expect(mateScore).toBeGreaterThan(99);
    expect(matedScore).toBeLessThan(1);
  });
});

// ─── calcAccuracy ─────────────────────────────────────────────────────────────

describe('calcAccuracy', () => {
  it('returns ~100 when average win% loss is 0 (perfect play)', () => {
    // At 0 loss: 103.1668 * exp(0) - 3.1669 ≈ 100
    expect(calcAccuracy(0)).toBeCloseTo(100, 0);
  });

  it('returns > 0 for moderate loss values', () => {
    // At 100% average win% loss the formula clamps to 0; use smaller values.
    expect(calcAccuracy(5)).toBeGreaterThan(0);
    expect(calcAccuracy(50)).toBeGreaterThan(0);
  });

  it('clamps to 0 when loss is very high', () => {
    // At extreme loss the formula can go negative; must clamp to 0
    expect(calcAccuracy(1000)).toBe(0);
  });

  it('clamps to maximum 100', () => {
    // Tiny negative loss (edge case) should not exceed 100
    expect(calcAccuracy(-0.0001)).toBeLessThanOrEqual(100);
  });

  it('decreases as average win% loss increases', () => {
    const losses = [0, 5, 10, 20, 50];
    for (let i = 1; i < losses.length; i++) {
      expect(calcAccuracy(losses[i])).toBeLessThan(calcAccuracy(losses[i - 1]));
    }
  });

  it('produces values roughly matching Lichess benchmarks', () => {
    // A typical club-player game has avg win% loss ~5-15 → accuracy 70-85
    const clubPlayer = calcAccuracy(10);
    expect(clubPlayer).toBeGreaterThan(60);
    expect(clubPlayer).toBeLessThan(95);
  });
});

// ─── classify ─────────────────────────────────────────────────────────────────

describe('classify', () => {
  it('classifies 0 cp loss as best', () => {
    expect(classify(0)).toBe('best');
  });

  it('classifies < 20 cp loss as best', () => {
    expect(classify(19)).toBe('best');
    expect(classify(1)).toBe('best');
  });

  it('classifies 20 cp loss as good', () => {
    expect(classify(20)).toBe('good');
  });

  it('classifies 20–49 cp loss as good', () => {
    expect(classify(49)).toBe('good');
  });

  it('classifies 50 cp loss as inaccuracy', () => {
    expect(classify(50)).toBe('inaccuracy');
  });

  it('classifies 50–99 cp loss as inaccuracy', () => {
    expect(classify(99)).toBe('inaccuracy');
  });

  it('classifies 100 cp loss as mistake', () => {
    expect(classify(100)).toBe('mistake');
  });

  it('classifies 100–299 cp loss as mistake', () => {
    expect(classify(299)).toBe('mistake');
  });

  it('classifies 300 cp loss as blunder', () => {
    expect(classify(300)).toBe('blunder');
  });

  it('classifies > 300 cp loss as blunder', () => {
    expect(classify(9999)).toBe('blunder');
  });

  // Boundary table: every exact threshold
  it.each([
    [0, 'best'],
    [19, 'best'],
    [20, 'good'],
    [49, 'good'],
    [50, 'inaccuracy'],
    [99, 'inaccuracy'],
    [100, 'mistake'],
    [299, 'mistake'],
    [300, 'blunder'],
    [500, 'blunder'],
  ] as const)('classify(%i) === "%s"', (cpLoss, expected) => {
    expect(classify(cpLoss)).toBe(expected);
  });
});
