import type { GameAnalysis, AnalysisProgress, MoveClassification } from '../engine/types';

interface Move {
  san: string;
  fen: string;
}

interface MoveHistoryProps {
  moves: Move[];
  /** 1-based ply index of the currently displayed position (0 = start). */
  highlightPlyIndex?: number;
  analysis?: GameAnalysis | null;
  isAnalyzing?: boolean;
  progress?: AnalysisProgress | null;
  onTryExample?: () => void;
}

const BADGE_LABELS: Partial<Record<MoveClassification, string>> = {
  blunder: '??',
  mistake: '?',
  inaccuracy: '?!',
};

const BADGE_CLASSES: Partial<Record<MoveClassification, string>> = {
  blunder: 'badge-blunder',
  mistake: 'badge-mistake',
  inaccuracy: 'badge-inaccuracy',
};

export function MoveHistory({
  moves,
  highlightPlyIndex,
  analysis,
  isAnalyzing,
  progress,
  onTryExample,
}: MoveHistoryProps) {
  // Build a lookup from plyIndex → classification for fast badge rendering
  const classificationByPly: Record<number, MoveClassification> = {};
  if (analysis) {
    for (const m of analysis.moves) {
      classificationByPly[m.plyIndex] = m.classification;
    }
  }

  if (moves.length === 0) {
    return (
      <div className="move-history empty-state">
        <div className="empty-state-icon">♟</div>
        <h3 className="empty-state-headline">Import a game to see your blunders</h3>
        <p className="empty-state-subtext">
          Paste a PGN, upload a .pgn file, or connect your Lichess account
        </p>
        {onTryExample && (
          <button className="try-example-btn" onClick={onTryExample}>
            Try Example
          </button>
        )}
      </div>
    );
  }

  const rows: Array<{
    number: number;
    white: Move;
    whiteIndex: number;
    black?: Move;
    blackIndex?: number;
  }> = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      number: i / 2 + 1,
      white: moves[i],
      whiteIndex: i + 1,
      black: moves[i + 1],
      blackIndex: i + 2,
    });
  }

  const blunderCount = analysis?.criticalMoments.filter(
    (m) => m.classification === 'blunder',
  ).length;
  const mistakeCount = analysis?.criticalMoments.filter(
    (m) => m.classification === 'mistake',
  ).length;
  const inaccuracyCount = analysis?.moves.filter(
    (m) => m.classification === 'inaccuracy',
  ).length;

  return (
    <div className="move-history">
      <h3>Move History</h3>

      {isAnalyzing && progress && (
        <div className="analysis-progress">
          <span className="analysis-progress-label">
            Analyzing… {progress.total > 0
              ? `${progress.analyzed}/${progress.total}`
              : ''}
          </span>
          <div className="analysis-progress-bar">
            <div
              className="analysis-progress-fill"
              style={{
                width:
                  progress.total > 0
                    ? `${Math.round((progress.analyzed / progress.total) * 100)}%`
                    : '0%',
              }}
            />
          </div>
        </div>
      )}

      {analysis && !isAnalyzing && (
        <div className="analysis-summary">
          <div className="analysis-accuracy">
            <span>White {analysis.accuracy.white}%</span>
            <span className="accuracy-sep">·</span>
            <span>Black {analysis.accuracy.black}%</span>
          </div>
          <div className="analysis-counts">
            {blunderCount! > 0 && (
              <span className="move-badge badge-blunder">{blunderCount} blunder{blunderCount !== 1 ? 's' : ''}</span>
            )}
            {mistakeCount! > 0 && (
              <span className="move-badge badge-mistake">{mistakeCount} mistake{mistakeCount !== 1 ? 's' : ''}</span>
            )}
            {inaccuracyCount! > 0 && (
              <span className="move-badge badge-inaccuracy">{inaccuracyCount} inaccurac{inaccuracyCount !== 1 ? 'ies' : 'y'}</span>
            )}
          </div>
        </div>
      )}

      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>White</th>
            <th>Black</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            // plyIndex is 0-based; white move i is plyIndex i, black move i+1 is plyIndex i+1
            const whitePly = row.whiteIndex - 1; // converts 1-based whiteIndex to 0-based plyIndex
            const blackPly = row.blackIndex !== undefined ? row.blackIndex - 1 : undefined;
            const whiteCls = classificationByPly[whitePly];
            const blackCls = blackPly !== undefined ? classificationByPly[blackPly] : undefined;

            return (
              <tr key={row.number}>
                <td className="move-number">{row.number}.</td>
                <td className={`move${highlightPlyIndex === row.whiteIndex ? ' move-active' : ''}`}>
                  {row.white.san}
                  {whiteCls && BADGE_LABELS[whiteCls] && (
                    <span className={`move-badge ${BADGE_CLASSES[whiteCls]}`}>
                      {BADGE_LABELS[whiteCls]}
                    </span>
                  )}
                </td>
                <td className={`move${highlightPlyIndex === row.blackIndex ? ' move-active' : ''}`}>
                  {row.black?.san ?? ''}
                  {row.black && blackCls && BADGE_LABELS[blackCls] && (
                    <span className={`move-badge ${BADGE_CLASSES[blackCls]}`}>
                      {BADGE_LABELS[blackCls]}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
