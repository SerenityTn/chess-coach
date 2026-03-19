import stockfishUrl from 'stockfish/src/stockfish-nnue-16-single.js?url';

export interface EngineResult {
  bestMove: string;
  score: number; // centipawns from side-to-move perspective
  isMate: boolean;
  mateIn?: number;
}

export class StockfishEngine {
  private worker: Worker;
  private onMessage: ((line: string) => void) | null = null;
  private initialized = false;

  constructor() {
    this.worker = new Worker(stockfishUrl);
    this.worker.onmessage = (event: MessageEvent) => {
      const line =
        typeof event.data === 'string' ? event.data : String(event.data);
      this.onMessage?.(line);
    };
  }

  private send(cmd: string): void {
    this.worker.postMessage(cmd);
  }

  private waitFor(predicate: (line: string) => boolean): Promise<string[]> {
    return new Promise((resolve) => {
      const collected: string[] = [];
      this.onMessage = (line) => {
        collected.push(line);
        if (predicate(line)) {
          this.onMessage = null;
          resolve(collected);
        }
      };
    });
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.send('uci');
    await this.waitFor((l) => l === 'uciok');
    this.send('isready');
    await this.waitFor((l) => l === 'readyok');
    this.initialized = true;
  }

  async analyze(
    fen: string,
    options: { depth?: number; moveTimeMs?: number } = {},
  ): Promise<EngineResult> {
    if (!this.initialized) throw new Error('StockfishEngine not initialized');

    this.send(`position fen ${fen}`);

    const goCmd = options.moveTimeMs
      ? `go movetime ${options.moveTimeMs}`
      : `go depth ${options.depth ?? 15}`;
    this.send(goCmd);

    const lines = await this.waitFor((l) => l.startsWith('bestmove'));

    let bestMove = '';
    let score = 0;
    let isMate = false;
    let mateIn: number | undefined;
    let lastInfoLine = '';

    for (const line of lines) {
      if (
        line.startsWith('info') &&
        (line.includes('score cp') || line.includes('score mate')) &&
        !line.includes('lowerbound') &&
        !line.includes('upperbound')
      ) {
        lastInfoLine = line;
      }
      if (line.startsWith('bestmove')) {
        bestMove = line.split(' ')[1] ?? '';
      }
    }

    if (lastInfoLine) {
      const cpMatch = lastInfoLine.match(/score cp (-?\d+)/);
      const mateMatch = lastInfoLine.match(/score mate (-?\d+)/);
      if (cpMatch) {
        score = parseInt(cpMatch[1], 10);
      } else if (mateMatch) {
        const m = parseInt(mateMatch[1], 10);
        isMate = true;
        mateIn = m;
        // Use large but finite value so win% calc works
        score = m > 0 ? 9999 : -9999;
      }
    }

    return { bestMove, score, isMate, mateIn };
  }

  terminate(): void {
    this.worker.terminate();
  }
}
