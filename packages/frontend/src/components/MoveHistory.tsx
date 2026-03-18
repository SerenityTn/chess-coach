interface Move {
  san: string;
  fen: string;
}

interface MoveHistoryProps {
  moves: Move[];
  /** 1-based ply index of the currently displayed position (0 = start). */
  highlightPlyIndex?: number;
}

export function MoveHistory({ moves, highlightPlyIndex }: MoveHistoryProps) {
  if (moves.length === 0) {
    return <div className="move-history empty">No moves yet</div>;
  }

  // Pair moves into rows: [white, black?]
  const rows: Array<{ number: number; white: Move; whiteIndex: number; black?: Move; blackIndex?: number }> = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      number: i / 2 + 1,
      white: moves[i],
      whiteIndex: i + 1,
      black: moves[i + 1],
      blackIndex: i + 2,
    });
  }

  return (
    <div className="move-history">
      <h3>Move History</h3>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>White</th>
            <th>Black</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.number}>
              <td className="move-number">{row.number}.</td>
              <td className={`move${highlightPlyIndex === row.whiteIndex ? ' move-active' : ''}`}>
                {row.white.san}
              </td>
              <td className={`move${highlightPlyIndex === row.blackIndex ? ' move-active' : ''}`}>
                {row.black?.san ?? ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
