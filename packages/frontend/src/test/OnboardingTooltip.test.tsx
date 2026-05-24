import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { OnboardingTooltip } from '../components/OnboardingTooltip';

describe('OnboardingTooltip', () => {
  // ── content ──

  it('renders all three classification labels', () => {
    render(<OnboardingTooltip onDismiss={vi.fn()} />);
    expect(screen.getByText('Blunder')).toBeInTheDocument();
    expect(screen.getByText('Mistake')).toBeInTheDocument();
    expect(screen.getByText('Inaccuracy')).toBeInTheDocument();
  });

  it('renders the "Got it!" dismiss button', () => {
    render(<OnboardingTooltip onDismiss={vi.fn()} />);
    expect(screen.getByRole('button', { name: /got it/i })).toBeInTheDocument();
  });

  it('renders the move-navigation hint text', () => {
    render(<OnboardingTooltip onDismiss={vi.fn()} />);
    expect(
      screen.getByText(/click any move in the list/i),
    ).toBeInTheDocument();
  });

  // ── interactions ──

  it('calls onDismiss when "Got it!" is clicked', () => {
    const onDismiss = vi.fn();
    render(<OnboardingTooltip onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button', { name: /got it/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('calls onDismiss when the overlay backdrop is clicked', () => {
    const onDismiss = vi.fn();
    const { container } = render(<OnboardingTooltip onDismiss={onDismiss} />);
    const overlay = container.querySelector('.onboarding-overlay')!;
    fireEvent.click(overlay);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does NOT call onDismiss when the inner panel is clicked', () => {
    const onDismiss = vi.fn();
    const { container } = render(<OnboardingTooltip onDismiss={onDismiss} />);
    const panel = container.querySelector('.onboarding-panel')!;
    fireEvent.click(panel);
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
