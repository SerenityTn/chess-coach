interface Move {
  san: string;
  fen: string;
}

interface MoveHistoryProps {
  moves: Move[];
}

export function MoveHistory({ moves }: MoveHistoryProps) {
  if (moves.length === 0) {
    return <div className="move-history empty">No moves yet</div>;
  }

  // Pair moves into rows: [white, black?]
  const rows: Array<{ number: number; white: Move; black?: Move }> = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({ number: i / 2 + 1, white: moves[i], black: moves[i + 1] });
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
              <td className="move">{row.white.san}</td>
              <td className="move">{row.black?.san ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
