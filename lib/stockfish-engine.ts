import { Chess } from 'chess.js';
import { searchPositionWithPv, type EnginePvResult } from './fast-chess-engine';

export type StockfishDepthPreset = 'fast' | 'balanced' | 'deep';

export const STOCKFISH_PRESETS: Record<
  StockfishDepthPreset,
  {
    depth: number;
    movetimeMs: number;
    deepVerifyDepth: number;
    deepVerifyMs: number;
  }
> = {
  fast: {
    depth: 9,
    movetimeMs: 420,
    deepVerifyDepth: 12,
    deepVerifyMs: 1000,
  },
  balanced: {
    depth: 12,
    movetimeMs: 950,
    deepVerifyDepth: 15,
    deepVerifyMs: 1850,
  },
  deep: {
    depth: 15,
    movetimeMs: 1800,
    deepVerifyDepth: 17,
    deepVerifyMs: 2800,
  },
};

export interface StockfishLine {
  multipv: number;
  depth: number;
  scoreCpWhite: number;
  mateIn?: number;
  bestFrom: string;
  bestTo: string;
  bestPromo?: 'n' | 'b' | 'r' | 'q';
  pv: string[];
  nodes?: number;
  isExact: boolean;
}

export interface StockfishPositionEval {
  scoreCpWhite: number;
  mateIn?: number;
  bestFrom: string;
  bestTo: string;
  bestPromo?: 'n' | 'b' | 'r' | 'q';
  pv: string[];
  reachedDepth: number;
  lines: StockfishLine[];
  engineSource: 'stockfish' | 'fallback';
  nodes?: number;
  timeMs?: number;
}

export interface StockfishSearchOptions {
  depth?: number;
  movetimeMs?: number;
  multiPv?: number;
  searchMoves?: string[];
  excludeMove?: { from: string; to: string; promo?: 'n' | 'b' | 'r' | 'q' };
  signal?: AbortSignal;
}

export interface StockfishTransport {
  postMessage: (cmd: string) => void;
  onMessage: (handler: (line: string) => void) => void;
  onError?: (handler: (err: unknown) => void) => void;
  terminate: () => void;
}

const STOCKFISH_WORKER_PATH = '/stockfish/stockfish-19-lite-single.js';

let customDriverFactory: (() => StockfishTransport) | null = null;

export function setStockfishDriverForTesting(
  driverFactory: (() => StockfishTransport) | null
): void {
  if (singletonClient) {
    singletonClient.dispose();
    singletonClient = null;
  }
  customDriverFactory = driverFactory;
}

function parseUciMove(uci: string): {
  from: string;
  to: string;
  promo?: 'n' | 'b' | 'r' | 'q';
} | null {
  if (!uci || uci === '(none)' || uci.length < 4) return null;
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const p = uci.length >= 5 ? uci[4] : undefined;
  const promo =
    p === 'q' || p === 'r' || p === 'b' || p === 'n' ? p : undefined;
  return { from, to, promo };
}

function mateToWhiteCp(mateWhite: number): number {
  if (mateWhite > 0) {
    return 30000 - Math.min(200, mateWhite) * 10;
  }
  return -30000 + Math.min(200, Math.abs(mateWhite)) * 10;
}

function getFilteredLegalUciMoves(
  fen: string,
  excludeMove?: { from: string; to: string; promo?: 'n' | 'b' | 'r' | 'q' }
): string[] | undefined {
  if (!excludeMove) return undefined;
  try {
    const ch = new Chess(fen);
    const legal = ch.moves({ verbose: true });
    const filtered: string[] = [];
    for (const m of legal) {
      const targetPromo = excludeMove.promo || 'q';
      const matchesExcluded =
        m.from === excludeMove.from &&
        m.to === excludeMove.to &&
        (!m.promotion || m.promotion === targetPromo);
      if (!matchesExcluded) {
        filtered.push(`${m.from}${m.to}${m.promotion || ''}`);
      }
    }
    return filtered;
  } catch {
    return undefined;
  }
}

interface ParsedInfoLine {
  depth: number;
  multipv: number;
  scoreCpWhite: number;
  mateIn?: number;
  pv: string[];
  nodes?: number;
  isExact: boolean;
}

function parseUciInfoLine(line: string, turn: 'w' | 'b'): ParsedInfoLine | null {
  if (!line.startsWith('info ')) return null;
  const tokens = line.trim().split(/\s+/);
  let depth = 0;
  let multipv = 1;
  let scoreKind: 'cp' | 'mate' | null = null;
  let scoreVal = 0;
  let nodes: number | undefined;
  let isBound = false;
  let pvStartIdx = -1;

  for (let i = 1; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === 'depth' && i + 1 < tokens.length) {
      depth = parseInt(tokens[++i], 10) || 0;
    } else if (tok === 'multipv' && i + 1 < tokens.length) {
      multipv = Math.max(1, parseInt(tokens[++i], 10) || 1);
    } else if (tok === 'nodes' && i + 1 < tokens.length) {
      const n = parseInt(tokens[++i], 10);
      if (Number.isFinite(n)) nodes = n;
    } else if (tok === 'score' && i + 2 < tokens.length) {
      const kind = tokens[++i];
      const raw = parseInt(tokens[++i], 10);
      if ((kind === 'cp' || kind === 'mate') && Number.isFinite(raw)) {
        scoreKind = kind;
        scoreVal = raw;
      }
      const next = tokens[i + 1];
      if (next === 'upperbound' || next === 'lowerbound') {
        isBound = true;
      }
    } else if (tok === 'pv') {
      pvStartIdx = i + 1;
      break;
    }
  }

  if (!scoreKind || depth <= 0 || pvStartIdx < 0 || pvStartIdx >= tokens.length) {
    return null;
  }

  const pv = tokens.slice(pvStartIdx).filter((m) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m));
  if (pv.length === 0) return null;

  const sideSign = turn === 'w' ? 1 : -1;
  let mateIn: number | undefined;
  let scoreCpWhite: number;

  if (scoreKind === 'mate') {
    mateIn = scoreVal * sideSign;
    if (mateIn === 0) {
      scoreCpWhite = turn === 'w' ? -30000 : 30000;
    } else {
      scoreCpWhite = mateToWhiteCp(mateIn);
    }
  } else {
    scoreCpWhite = scoreVal * sideSign;
  }

  return {
    depth,
    multipv,
    scoreCpWhite,
    mateIn,
    pv,
    nodes,
    isExact: !isBound,
  };
}

class StockfishUciClient {
  private transport: StockfishTransport | null = null;
  private readyPromise: Promise<boolean> | null = null;
  private queue: Promise<void> = Promise.resolve();
  private lastMultiPv = 1;
  private currentLineHandler: ((line: string) => void) | null = null;
  private activeSearchStop: (() => void) | null = null;
  private activeErrorHandler: (() => void) | null = null;
  private disposed = false;

  private resetTransport(): void {
    const oldTransport = this.transport;
    this.transport = null;
    this.readyPromise = null;
    this.lastMultiPv = 1;
    this.currentLineHandler = null;
    this.activeSearchStop = null;
    this.activeErrorHandler = null;
    if (oldTransport) {
      try {
        oldTransport.terminate();
      } catch {
        // ignore
      }
    }
  }

  private createTransport(): StockfishTransport | null {
    if (customDriverFactory) {
      return customDriverFactory();
    }
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      return null;
    }
    try {
      const worker = new Worker(STOCKFISH_WORKER_PATH);
      return {
        postMessage: (cmd: string) => worker.postMessage(cmd),
        onMessage: (handler: (line: string) => void) => {
          worker.onmessage = (ev: MessageEvent) => {
            if (typeof ev.data === 'string') {
              handler(ev.data);
            }
          };
        },
        onError: (handler: (err: unknown) => void) => {
          worker.onerror = (err) => handler(err);
        },
        terminate: () => worker.terminate(),
      };
    } catch {
      return null;
    }
  }

  private ensureReady(): Promise<boolean> {
    if (this.disposed) return Promise.resolve(false);
    if (this.readyPromise) return this.readyPromise;

    const transport = this.createTransport();
    if (!transport) {
      this.readyPromise = Promise.resolve(false);
      return this.readyPromise;
    }

    this.transport = transport;
    this.readyPromise = new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(bootTimeout);
        this.currentLineHandler = null;
        if (!ok) {
          this.dispose();
        }
        resolve(ok);
      };

      const bootTimeout = setTimeout(() => finish(false), 12000);

      transport.onError?.(() => {
        if (!settled) {
          finish(false);
        } else {
          this.activeErrorHandler?.();
        }
      });
      transport.onMessage((rawLine) => {
        const lines = String(rawLine).split(/\r?\n/);
        for (const line of lines) {
          if (!line) continue;
          if (!settled) {
            if (line === 'uciok') {
              transport.postMessage('setoption name Hash value 32');
              transport.postMessage('setoption name Ponder value false');
              transport.postMessage('isready');
            } else if (line === 'readyok') {
              finish(true);
            }
          } else {
            this.currentLineHandler?.(line);
          }
        }
      });

      transport.postMessage('uci');
    });

    return this.readyPromise;
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task);
    this.queue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  abortActive(): void {
    this.activeSearchStop?.();
  }

  async resetGame(): Promise<void> {
    await this.enqueue(async () => {
      const ok = await this.ensureReady();
      if (!ok || !this.transport) return;
      await this.sendAndWaitReady('ucinewgame');
    });
  }

  private sendAndWaitReady(command?: string): Promise<boolean> {
    const transport = this.transport;
    if (!transport) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (this.currentLineHandler === onLine) {
          this.currentLineHandler = null;
        }
        if (this.activeErrorHandler === onErr) {
          this.activeErrorHandler = null;
        }
        resolve(ok);
      };
      const onLine = (line: string) => {
        if (line === 'readyok') finish(true);
      };
      const onErr = () => finish(false);
      const timer = setTimeout(() => finish(false), 2500);
      this.currentLineHandler = onLine;
      this.activeErrorHandler = onErr;
      try {
        if (command) transport.postMessage(command);
        transport.postMessage('isready');
      } catch {
        finish(false);
      }
    });
  }

  async evaluatePosition(
    fen: string,
    options: StockfishSearchOptions = {}
  ): Promise<StockfishPositionEval | null> {
    if (options.signal?.aborted) return null;

    return this.enqueue(async () => {
      if (options.signal?.aborted) return null;
      const ok = await this.ensureReady();
      if (!ok || !this.transport) {
        return null;
      }

      const depth = Math.max(1, Math.min(22, options.depth ?? 12));
      const movetimeMs = Math.max(120, Math.min(8000, options.movetimeMs ?? 850));
      const multiPv = Math.max(1, Math.min(4, options.multiPv ?? 1));

      let isReady = false;
      if (multiPv !== this.lastMultiPv) {
        isReady = await this.sendAndWaitReady(`setoption name MultiPV value ${multiPv}`);
        if (isReady) this.lastMultiPv = multiPv;
      } else {
        isReady = await this.sendAndWaitReady();
      }

      if (!isReady) {
        this.resetTransport();
        return null;
      }

      if (options.signal?.aborted || !this.transport) return null;

      const turn: 'w' | 'b' = fen.trim().split(/\s+/)[1] === 'b' ? 'b' : 'w';
      const searchMoves =
        options.searchMoves ??
        getFilteredLegalUciMoves(fen, options.excludeMove);

      if (Array.isArray(searchMoves) && searchMoves.length === 0) {
        return null;
      }

      const startedAt = Date.now();
      const transport = this.transport;

      return new Promise<StockfishPositionEval | null>((resolve) => {
        let settled = false;
        let stopSent = false;
        const linesBySlot = new Map<string, ParsedInfoLine>();
        let maxDepthSeen = 0;

        const sendStop = () => {
          if (stopSent || settled) return;
          stopSent = true;
          try {
            transport.postMessage('stop');
          } catch {
            // ignore
          }
        };

        const softTimer = setTimeout(sendStop, movetimeMs);
        const hardTimer = setTimeout(() => {
          finalize(null, true);
        }, movetimeMs + 1500);

        const onAbort = () => {
          sendStop();
        };
        const onWorkerError = () => {
          finalize(null, true);
        };
        options.signal?.addEventListener('abort', onAbort, { once: true });
        this.activeSearchStop = sendStop;
        this.activeErrorHandler = onWorkerError;

        const finalize = (bestMoveToken: string | null, shouldResetTransport = false) => {
          if (settled) return;
          settled = true;
          clearTimeout(softTimer);
          clearTimeout(hardTimer);
          options.signal?.removeEventListener('abort', onAbort);
          if (this.activeSearchStop === sendStop) {
            this.activeSearchStop = null;
          }
          if (this.activeErrorHandler === onWorkerError) {
            this.activeErrorHandler = null;
          }
          this.currentLineHandler = null;
          if (shouldResetTransport) {
            this.resetTransport();
          }

          if (options.signal?.aborted) {
            resolve(null);
            return;
          }

          // Pick the deepest entry per multipv slot (preferring exact scores over bounds)
          const bestByPv = new Map<number, ParsedInfoLine>();
          for (const entry of linesBySlot.values()) {
            const existing = bestByPv.get(entry.multipv);
            if (!existing) {
              bestByPv.set(entry.multipv, entry);
            } else if (
              entry.depth > existing.depth ||
              (entry.depth === existing.depth && entry.isExact && !existing.isExact)
            ) {
              bestByPv.set(entry.multipv, entry);
            }
          }

          const sortedLines: StockfishLine[] = Array.from(bestByPv.values())
            .sort((a, b) => {
              if (a.depth !== b.depth) return b.depth - a.depth;
              const scoreA =
                (a.mateIn !== undefined ? (a.mateIn > 0 ? 30000 - a.mateIn : -30000 - a.mateIn) : a.scoreCpWhite) *
                (turn === 'w' ? 1 : -1);
              const scoreB =
                (b.mateIn !== undefined ? (b.mateIn > 0 ? 30000 - b.mateIn : -30000 - b.mateIn) : b.scoreCpWhite) *
                (turn === 'w' ? 1 : -1);
              if (scoreA !== scoreB) return scoreB - scoreA;
              return a.multipv - b.multipv;
            })
            .map((entry) => {
              const parsedFirst = parseUciMove(entry.pv[0]);
              return {
                multipv: entry.multipv,
                depth: entry.depth,
                scoreCpWhite: entry.scoreCpWhite,
                mateIn: entry.mateIn,
                bestFrom: parsedFirst?.from || '',
                bestTo: parsedFirst?.to || '',
                bestPromo: parsedFirst?.promo,
                pv: entry.pv,
                nodes: entry.nodes,
                isExact: entry.isExact,
              };
            })
            .filter((l) => Boolean(l.bestFrom && l.bestTo));

          const parsedBest = bestMoveToken ? parseUciMove(bestMoveToken) : null;
          // Keep topLine strictly aligned with Stockfish's reported bestmove when present in MultiPV lines
          const matchingBestIdx = parsedBest
            ? sortedLines.findIndex(
                (l) =>
                  l.bestFrom === parsedBest.from &&
                  l.bestTo === parsedBest.to &&
                  (!parsedBest.promo || l.bestPromo === parsedBest.promo)
              )
            : -1;
          if (matchingBestIdx > 0) {
            const [matchedLine] = sortedLines.splice(matchingBestIdx, 1);
            sortedLines.unshift(matchedLine);
          }

          const topLine = sortedLines[0];

          if (!topLine && !parsedBest) {
            resolve(null);
            return;
          }

          const bestFrom = topLine?.bestFrom || parsedBest?.from || '';
          const bestTo = topLine?.bestTo || parsedBest?.to || '';
          const bestPromo = topLine?.bestPromo || parsedBest?.promo;
          const pv =
            topLine && topLine.pv.length > 0
              ? topLine.pv
              : bestFrom && bestTo
                ? [`${bestFrom}${bestTo}${bestPromo || ''}`]
                : [];

          resolve({
            scoreCpWhite: topLine?.scoreCpWhite ?? 0,
            mateIn: topLine?.mateIn,
            bestFrom,
            bestTo,
            bestPromo,
            pv,
            reachedDepth: Math.max(maxDepthSeen, topLine?.depth ?? 1),
            lines: sortedLines,
            engineSource: 'stockfish',
            nodes: topLine?.nodes,
            timeMs: Date.now() - startedAt,
          });
        };

        this.currentLineHandler = (line) => {
          if (line.startsWith('info ')) {
            const parsed = parseUciInfoLine(line, turn);
            if (parsed) {
              if (parsed.depth > maxDepthSeen) {
                maxDepthSeen = parsed.depth;
              }
              const key = `${parsed.depth}:${parsed.multipv}`;
              const prev = linesBySlot.get(key);
              if (!prev || (parsed.isExact && !prev.isExact)) {
                linesBySlot.set(key, parsed);
              }
            }
          } else if (line.startsWith('bestmove ')) {
            const token = line.trim().split(/\s+/)[1] || '';
            finalize(token);
          }
        };

        transport.postMessage(`position fen ${fen}`);
        const movesClause =
          searchMoves && searchMoves.length > 0
            ? ` searchmoves ${searchMoves.join(' ')}`
            : '';
        transport.postMessage(`go depth ${depth}${movesClause}`);
      });
    });
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    this.disposed = true;
    this.activeSearchStop?.();
    if (this.transport) {
      try {
        this.transport.postMessage('quit');
      } catch {
        // ignore
      }
      try {
        this.transport.terminate();
      } catch {
        // ignore
      }
      this.transport = null;
    }
    this.readyPromise = null;
  }
}

let singletonClient: StockfishUciClient | null = null;

function getClient(): StockfishUciClient {
  if (!singletonClient || singletonClient.isDisposed()) {
    singletonClient = new StockfishUciClient();
  }
  return singletonClient;
}

export function abortPendingStockfishSearches(): void {
  singletonClient?.abortActive();
}

export async function resetStockfishHash(): Promise<void> {
  if (!singletonClient) return;
  await singletonClient.resetGame();
}

function uciListToPvSteps(pv: string[]): EnginePvResult['pv'] {
  const out: EnginePvResult['pv'] = [];
  for (const uci of pv) {
    const parsed = parseUciMove(uci);
    if (parsed) out.push(parsed);
  }
  return out;
}

export function stockfishEvalToEnginePv(
  evalRes: StockfishPositionEval | null,
  lineIndex = 0
): EnginePvResult | null {
  if (!evalRes) return null;
  if (lineIndex === 0) {
    return {
      scoreCpWhite: evalRes.scoreCpWhite,
      mateIn: evalRes.mateIn,
      bestFrom: evalRes.bestFrom,
      bestTo: evalRes.bestTo,
      bestPromo: evalRes.bestPromo,
      pv: uciListToPvSteps(evalRes.pv),
      reachedDepth: evalRes.reachedDepth,
    };
  }
  const line = evalRes.lines[lineIndex];
  if (!line) return null;
  return {
    scoreCpWhite: line.scoreCpWhite,
    mateIn: line.mateIn,
    bestFrom: line.bestFrom,
    bestTo: line.bestTo,
    bestPromo: line.bestPromo,
    pv: uciListToPvSteps(line.pv),
    reachedDepth: line.depth,
  };
}

export async function evaluatePositionWithStockfish(
  fen: string,
  options: StockfishSearchOptions = {}
): Promise<StockfishPositionEval | null> {
  // Handle immediate terminal positions cleanly without invoking worker
  try {
    const ch = new Chess(fen);
    if (ch.isCheckmate()) {
      const winnerIsBlack = ch.turn() === 'w';
      return {
        scoreCpWhite: winnerIsBlack ? -30000 : 30000,
        mateIn: 0,
        bestFrom: '',
        bestTo: '',
        pv: [],
        reachedDepth: 1,
        lines: [],
        engineSource: 'stockfish',
      };
    }
    if (ch.isDraw()) {
      return {
        scoreCpWhite: 0,
        bestFrom: '',
        bestTo: '',
        pv: [],
        reachedDepth: 1,
        lines: [],
        engineSource: 'stockfish',
      };
    }
  } catch {
    return null;
  }

  const sfResult = await getClient().evaluatePosition(fen, options);
  if (sfResult) return sfResult;
  if (options.signal?.aborted) return null;

  // Fallback ONLY if Web Worker WASM is unavailable in current runtime
  const fallback = searchPositionWithPv(
    fen,
    {
      maxDepth: Math.min(5, Math.max(3, Math.floor((options.depth ?? 10) / 3))),
      budgetMs: Math.min(450, options.movetimeMs ?? 350),
      quiescencePlies: 4,
      deterministic: true,
      maxNodes: 160000,
      excludeMove: options.excludeMove,
    },
    6
  );

  if (!fallback) return null;

  const fallbackPvStrings = fallback.pv.map((m) => `${m.from}${m.to}${m.promo || ''}`);

  return {
    scoreCpWhite: fallback.scoreCpWhite,
    mateIn: fallback.mateIn,
    bestFrom: fallback.bestFrom,
    bestTo: fallback.bestTo,
    bestPromo: fallback.bestPromo,
    pv: fallbackPvStrings,
    reachedDepth: fallback.reachedDepth,
    lines: [
      {
        multipv: 1,
        depth: fallback.reachedDepth,
        scoreCpWhite: fallback.scoreCpWhite,
        mateIn: fallback.mateIn,
        bestFrom: fallback.bestFrom,
        bestTo: fallback.bestTo,
        bestPromo: fallback.bestPromo,
        pv: fallbackPvStrings,
        isExact: true,
      },
    ],
    engineSource: 'fallback',
  };
}
