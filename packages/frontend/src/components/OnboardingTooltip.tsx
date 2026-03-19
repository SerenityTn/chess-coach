interface OnboardingTooltipProps {
  onDismiss: () => void;
}

export function OnboardingTooltip({ onDismiss }: OnboardingTooltipProps) {
  return (
    <div className="onboarding-overlay" onClick={onDismiss}>
      <div className="onboarding-panel" onClick={(e) => e.stopPropagation()}>
        <h3 className="onboarding-title">Understanding your analysis</h3>
        <ul className="onboarding-tips">
          <li>
            <span className="move-badge badge-blunder">Blunder</span>
            A move that throws away a large advantage — look out for these!
          </li>
          <li>
            <span className="move-badge badge-mistake">Mistake</span>
            A significant error that hurts your position.
          </li>
          <li>
            <span className="move-badge badge-inaccuracy">Inaccuracy</span>
            A minor suboptimal choice — still worth reviewing.
          </li>
        </ul>
        <p className="onboarding-hint">
          Click any move in the list to jump to that board position and study what happened.
        </p>
        <button className="onboarding-dismiss-btn" onClick={onDismiss}>
          Got it!
        </button>
      </div>
    </div>
  );
}
