import { useState, useRef, useCallback } from 'react';
import { Chess } from 'chess.js';

interface LichessGame {
  id: string;
  pgn: string;
  players: {
    white: { user?: { name: string }; rating?: number };
    black: { user?: { name: string }; rating?: number };
  };
  opening?: { name: string };
  createdAt: number;
}

type ImportSource = 'paste' | 'file' | 'lichess';

interface PgnImportProps {
  onImport: (pgn: string, source: ImportSource) => void;
  onClose: () => void;
}

function validatePgn(pgn: string): boolean {
  try {
    const chess = new Chess();
    chess.loadPgn(pgn.trim());
    return chess.history().length > 0;
  } catch {
    return false;
  }
}

export function PgnImport({ onImport, onClose }: PgnImportProps) {
  const [tab, setTab] = useState<'paste' | 'file' | 'lichess'>('paste');
  const [pgnText, setPgnText] = useState('');
  const [lichessUsername, setLichessUsername] = useState('');
  const [lichessGames, setLichessGames] = useState<LichessGame[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handlePasteImport() {
    if (!pgnText.trim()) {
      setError('Please paste a PGN string.');
      return;
    }
    if (!validatePgn(pgnText)) {
      setError('Invalid PGN. Please check your input.');
      return;
    }
    onImport(pgnText.trim(), 'paste');
  }

  function readFileAsPgn(file: File) {
    if (!file.name.endsWith('.pgn') && file.type !== 'application/x-chess-pgn') {
      // Accept any text-like file
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (!validatePgn(text)) {
        setError('Invalid PGN file.');
        return;
      }
      onImport(text.trim(), 'file');
    };
    reader.onerror = () => setError('Failed to read file.');
    reader.readAsText(file);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) readFileAsPgn(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) readFileAsPgn(file);
  }

  const fetchLichessGames = useCallback(async () => {
    if (!lichessUsername.trim()) {
      setError('Please enter a Lichess username.');
      return;
    }
    setLoading(true);
    setError(null);
    setLichessGames([]);
    try {
      const resp = await fetch(
        `https://lichess.org/api/games/user/${encodeURIComponent(lichessUsername.trim())}?max=10&pgnInJson=true`,
        { headers: { Accept: 'application/x-ndjson' } },
      );
      if (!resp.ok) {
        if (resp.status === 404) throw new Error('User not found on Lichess.');
        throw new Error(`Lichess API error: ${resp.status}`);
      }
      const text = await resp.text();
      const games: LichessGame[] = text
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line) as LichessGame)
        .filter((g) => g.pgn);
      if (games.length === 0) {
        setError('No games found for this user.');
      } else {
        setLichessGames(games);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to fetch games.');
    } finally {
      setLoading(false);
    }
  }, [lichessUsername]);

  function formatGameLabel(game: LichessGame): string {
    const white = game.players.white.user?.name ?? 'White';
    const black = game.players.black.user?.name ?? 'Black';
    const wRating = game.players.white.rating ?? '?';
    const bRating = game.players.black.rating ?? '?';
    const date = new Date(game.createdAt).toLocaleDateString();
    const opening = game.opening ? ` · ${game.opening.name}` : '';
    return `${white} (${wRating}) vs ${black} (${bRating}) · ${date}${opening}`;
  }

  return (
    <div className="pgn-import-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pgn-import-modal">
        <div className="pgn-import-header">
          <h2>Import Game</h2>
          <button className="pgn-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="pgn-tabs">
          <button
            className={`pgn-tab ${tab === 'paste' ? 'active' : ''}`}
            onClick={() => { setTab('paste'); setError(null); }}
          >
            Paste PGN
          </button>
          <button
            className={`pgn-tab ${tab === 'file' ? 'active' : ''}`}
            onClick={() => { setTab('file'); setError(null); }}
          >
            Upload File
          </button>
          <button
            className={`pgn-tab ${tab === 'lichess' ? 'active' : ''}`}
            onClick={() => { setTab('lichess'); setError(null); }}
          >
            Lichess
          </button>
        </div>

        <div className="pgn-tab-content">
          {tab === 'paste' && (
            <div className="pgn-paste-tab">
              <textarea
                className="pgn-textarea"
                placeholder="Paste PGN here…&#10;&#10;Example:&#10;1. e4 e5 2. Nf3 Nc6 3. Bb5"
                value={pgnText}
                onChange={(e) => { setPgnText(e.target.value); setError(null); }}
                rows={8}
              />
              {error && <p className="pgn-error">{error}</p>}
              <button
                className="pgn-import-btn"
                onClick={handlePasteImport}
                disabled={!pgnText.trim()}
              >
                Import
              </button>
            </div>
          )}

          {tab === 'file' && (
            <div className="pgn-file-tab">
              <div
                className={`pgn-dropzone ${isDragging ? 'dragging' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="pgn-dropzone-icon">📂</div>
                <p>Drop a .pgn file here or <span className="pgn-browse-link">browse</span></p>
                <p className="pgn-dropzone-hint">Supports standard PGN format</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pgn,text/plain"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
              {error && <p className="pgn-error">{error}</p>}
            </div>
          )}

          {tab === 'lichess' && (
            <div className="pgn-lichess-tab">
              <div className="pgn-lichess-input-row">
                <input
                  className="pgn-username-input"
                  type="text"
                  placeholder="Lichess username"
                  value={lichessUsername}
                  onChange={(e) => { setLichessUsername(e.target.value); setError(null); }}
                  onKeyDown={(e) => e.key === 'Enter' && fetchLichessGames()}
                />
                <button
                  className="pgn-fetch-btn"
                  onClick={fetchLichessGames}
                  disabled={loading || !lichessUsername.trim()}
                >
                  {loading ? 'Fetching…' : 'Fetch Games'}
                </button>
              </div>
              {error && <p className="pgn-error">{error}</p>}
              {lichessGames.length > 0 && (
                <ul className="pgn-game-list">
                  {lichessGames.map((game) => (
                    <li key={game.id} className="pgn-game-item">
                      <button
                        className="pgn-game-btn"
                        onClick={() => onImport(game.pgn, 'lichess')}
                      >
                        {formatGameLabel(game)}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
