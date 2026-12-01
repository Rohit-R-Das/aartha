import type { Candle, Timeframe } from "./types";
import { analyseStock } from "./analysis";
import type { MarketOverview, Quote, UserSettings } from "./types";
import { DEFAULT_SETTINGS } from "./types";

export interface BacktestParams {
  symbol: string;
  name: string;
  sector: string;
  timeframe: Timeframe;
  slippage: number;
  costPerTrade: number;
  minScore: number;
}

export interface BacktestResult {
  trades: number;
  wins: number;
  losses: number;
  winRate: number | null;
  avgWin: number | null;
  avgLoss: number | null;
  profitFactor: number | null;
  maxDD: number | null;
  t1Hits: number;
  slHits: number;
  avgHoldBars: number | null;
  netPnl: number;
  note: string;
  equity: { i: number; v: number }[];
}

export function walkForward(
  candles: Candle[],
  params: BacktestParams,
  quoteFactory: (c: Candle) => Quote,
  market: MarketOverview,
  settings: UserSettings = DEFAULT_SETTINGS,
): BacktestResult {
  const empty = (note: string): BacktestResult => ({
    trades: 0,
    wins: 0,
    losses: 0,
    winRate: null,
    avgWin: null,
    avgLoss: null,
    profitFactor: null,
    maxDD: null,
    t1Hits: 0,
    slHits: 0,
    avgHoldBars: null,
    netPnl: 0,
    note,
    equity: [],
  });
  const sample = candles.slice(-260);
  if (sample.length < 80) return empty("Insufficient history for a walk-forward test.");

  const pnls: number[] = [];
  const holds: number[] = [];
  let t1Hits = 0;
  let slHits = 0;
  let eq = 0;
  const equity: { i: number; v: number }[] = [];
  let peak = 0;
  let maxDD = 0;

  const step = Math.max(6, Math.floor(sample.length / 24));
  for (let i = 60; i < sample.length - 12; i += step) {
    const window = sample.slice(Math.max(0, i - 180), i + 1);
    const last = window[window.length - 1];
    const analysis = analyseStock({
      symbol: params.symbol,
      name: params.name,
      sector: params.sector,
      timeframe: params.timeframe,
      dataMode: "delayed",
      candles: window,
      quote: quoteFactory(last),
      peers: [],
      market,
      settings: { ...settings, minAiScore: params.minScore },
    });
    if (analysis.conflict || analysis.plan.side === "none" || analysis.masterScore < params.minScore) continue;
    const entry = analysis.plan.preferred ?? last.close;
    const t1 = analysis.plan.t1;
    const sl = analysis.plan.stop;
    if (t1 == null || sl == null) continue;
    const long = analysis.plan.side === "long";
    let exit = entry;
    let hold = 12;
    let reason: "t1" | "sl" | "time" = "time";
    for (let k = 1; k <= 12 && i + k < sample.length; k++) {
      const bar = sample[i + k];
      if (long) {
        if (bar.low <= sl) {
          exit = sl;
          reason = "sl";
          hold = k;
          break;
        }
        if (bar.high >= t1) {
          exit = t1;
          reason = "t1";
          hold = k;
          break;
        }
      } else {
        if (bar.high >= sl) {
          exit = sl;
          reason = "sl";
          hold = k;
          break;
        }
        if (bar.low <= t1) {
          exit = t1;
          reason = "t1";
          hold = k;
          break;
        }
      }
      exit = bar.close;
      hold = k;
    }
    const slip = params.slippage;
    const raw = long ? exit - entry : entry - exit;
    const pnl = raw - slip * 2 - params.costPerTrade;
    pnls.push(pnl);
    holds.push(hold);
    if (reason === "t1") t1Hits += 1;
    if (reason === "sl") slHits += 1;
    eq += pnl;
    peak = Math.max(peak, eq);
    maxDD = Math.max(maxDD, peak - eq);
    equity.push({ i, v: eq });
  }

  if (!pnls.length)
    return empty("No trades passed the score and agreement filters in this sample. That is expected.");

  const wins = pnls.filter((x) => x > 0);
  const losses = pnls.filter((x) => x <= 0);
  const avgWin = wins.length ? wins.reduce((a, b) => a + b, 0) / wins.length : null;
  const avgLoss = losses.length ? losses.reduce((a, b) => a + b, 0) / losses.length : null;
  const gp = wins.reduce((a, b) => a + b, 0);
  const gl = Math.abs(losses.reduce((a, b) => a + b, 0));
  return {
    trades: pnls.length,
    wins: wins.length,
    losses: losses.length,
    winRate: pnls.length ? wins.length / pnls.length : null,
    avgWin,
    avgLoss,
    profitFactor: gl > 0 ? gp / gl : null,
    maxDD,
    t1Hits,
    slHits,
    avgHoldBars: holds.length ? holds.reduce((a, b) => a + b, 0) / holds.length : null,
    netPnl: eq,
    note: "Walk-forward on this symbol only. No look-ahead. Not an audited live track record.",
    equity,
  };
}
