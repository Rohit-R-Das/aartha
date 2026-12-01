import type { Bias, Candle, MarkovState, ModelVerdict, RegimeLabel } from "./types";
import { clamp, linreg, mean, ridge, sigmoid, stdev, sum } from "./math";
import { atr, ema, macd, rsiWilder, rvol, vwapSession } from "./indicators";
import { minutesFromOpen } from "./market-hours";

function closes(cs: Candle[]): number[] {
  return cs.map((c) => c.close);
}

type FeatureCache = Array<number[] | null>;

function featuresAll(cs: Candle[]): FeatureCache {
  const n = cs.length;
  const out: FeatureCache = Array(n).fill(null);
  if (n < 31) return out;
  const c = cs.map((x) => x.close);
  const e20 = ema(c, 20);
  const e50 = ema(c, 50);
  const vw = vwapSession(cs);
  const rsi = rsiWilder(c, 14);
  const m = macd(c);
  const a = atr(cs, 14);
  const rv = rvol(cs, 20);
  for (let i = 30; i < n; i++) {
    const e20v = e20[i];
    const rsiV = rsi[i];
    const atrV = a[i];
    if (e20v == null || rsiV == null || atrV == null || c[i] <= 0) continue;
    const px = c[i];
    const ret1 = cs[i - 1].close > 0 ? px / cs[i - 1].close - 1 : 0;
    const ret5 = cs[i - 5].close > 0 ? px / cs[i - 5].close - 1 : 0;
    const tod = clamp(minutesFromOpen(cs[i].time) / 375, 0, 1);
    out[i] = [
      1,
      ret1 * 100,
      ret5 * 100,
      rv[i] ?? 1,
      vw[i] != null ? ((px - (vw[i] as number)) / px) * 100 : 0,
      ((px - e20v) / e20v) * 100,
      e50[i] != null ? ((px - (e50[i] as number)) / (e50[i] as number)) * 100 : 0,
      (rsiV - 50) / 50,
      m.hist[i] ?? 0,
      (atrV / px) * 100,
      tod,
    ];
  }
  return out;
}

export function timeseriesRange(
  candles: Candle[],
  barsLeft: number,
): { low: number; high: number; confidence: number; bias: Bias } | null {
  if (candles.length < 40) return null;
  const c = closes(candles);
  const rets = [];
  for (let i = 1; i < c.length; i++) rets.push(c[i] / c[i - 1] - 1);
  const mu = mean(rets.slice(-40));
  const sd = stdev(rets.slice(-40));
  const xs = rets.slice(-30).map((_, i) => i);
  const ys = c.slice(-30);
  const { slope, r2 } = linreg(xs, ys);
  const px = c[c.length - 1];
  const vol = sd * Math.sqrt(Math.max(1, barsLeft));
  const drift = mu * barsLeft * px;
  return {
    low: px + drift - 1.28 * vol * px,
    high: px + drift + 1.28 * vol * px,
    confidence: clamp(r2, 0.15, 0.75),
    bias: slope > 0 ? "bullish" : slope < 0 ? "bearish" : "neutral",
  };
}

function markovStateFromRet(ret: number, sd: number): MarkovState {
  if (sd <= 0) return "Neutral";
  const z = ret / sd;
  if (z > 1.2) return "Strong Bull";
  if (z > 0.25) return "Bull";
  if (z < -1.2) return "Strong Bear";
  if (z < -0.25) return "Bear";
  return "Neutral";
}

const MARKOV_STATES: MarkovState[] = ["Strong Bull", "Bull", "Neutral", "Bear", "Strong Bear"];

export function markovModel(candles: Candle[]): {
  state: MarkovState;
  next: { state: MarkovState; p: number }[];
  available: boolean;
  note: string;
  bias: Bias;
} {
  if (candles.length < 60)
    return {
      state: "Neutral",
      next: [],
      available: false,
      note: "Insufficient historical data for Markov transitions.",
      bias: "uncertain",
    };
  const c = closes(candles);
  const rets: number[] = [];
  for (let i = 1; i < c.length; i++) rets.push(c[i] / c[i - 1] - 1);
  const sd = stdev(rets);
  const states = rets.map((r) => markovStateFromRet(r, sd));
  const idx = (s: MarkovState) => MARKOV_STATES.indexOf(s);
  const count = Array.from({ length: 5 }, () => Array(5).fill(0));
  for (let i = 1; i < states.length; i++) count[idx(states[i - 1])][idx(states[i])] += 1;
  const cur = states[states.length - 1];
  const row = count[idx(cur)];
  const tot = sum(row);
  if (tot < 12)
    return {
      state: cur,
      next: [],
      available: false,
      note: "Insufficient historical data for reliable Markov probability.",
      bias: "uncertain",
    };
  const next = MARKOV_STATES.map((state, i) => ({ state, p: row[i] / tot }));
  const bullP = next[0].p + next[1].p;
  const bearP = next[3].p + next[4].p;
  const bias: Bias = bullP - bearP > 0.12 ? "bullish" : bearP - bullP > 0.12 ? "bearish" : "neutral";
  return { state: cur, next, available: true, note: `Estimated from ${tot} transitions in this sample.`, bias };
}

const HMM_LABELS: RegimeLabel[] = [
  "Bullish Trend",
  "Bearish Trend",
  "Sideways",
  "High Volatility",
  "Low Volatility",
  "Momentum Expansion",
  "Momentum Weakening",
];

export function hmmRegime(candles: Candle[]): {
  regime: RegimeLabel;
  confidence: number;
  available: boolean;
  note: string;
  bias: Bias;
} {
  if (candles.length < 80)
    return {
      regime: "Sideways",
      confidence: 0,
      available: false,
      note: "Insufficient data for HMM regime detection.",
      bias: "uncertain",
    };
  const c = closes(candles);
  const rets: number[] = [0];
  for (let i = 1; i < c.length; i++) rets.push(c[i] / c[i - 1] - 1);
  const vol = rets.map((_, i) => {
    const s = rets.slice(Math.max(0, i - 12), i + 1);
    return stdev(s.length > 2 ? s : [0, 0]);
  });
  const rv = rvol(candles, 20).map((v) => v ?? 1);
  const e20 = ema(c, 20);
  const scores: number[][] = candles.map((_, i) => {
    const r = rets[i];
    const v = vol[i];
    const above = isFinite(e20[i] as number) && c[i] > (e20[i] as number);
    return [
      (above ? 1 : 0) + r * 40,
      (above ? 0 : 1) - r * 40,
      1 - Math.abs(r) * 50,
      v * 80,
      (0.01 - v) * 80,
      (rv[i] ?? 1) + Math.abs(r) * 30,
      1.2 - (rv[i] ?? 1),
    ];
  });
  const path: number[] = scores.map((s) => {
    let m = 0;
    for (let k = 1; k < s.length; k++) if (s[k] > s[m]) m = k;
    return m;
  });
  const lastI = path[path.length - 1];
  const window = path.slice(-24);
  const agree = window.filter((x) => x === lastI).length / window.length;
  const regime = HMM_LABELS[lastI];
  const bias: Bias =
    regime === "Bullish Trend" || regime === "Momentum Expansion"
      ? "bullish"
      : regime === "Bearish Trend"
        ? "bearish"
        : "neutral";
  return {
    regime,
    confidence: clamp(agree, 0.2, 0.9),
    available: true,
    note: "Hidden regime inferred from returns, volatility and relative volume on this sample.",
    bias,
  };
}

export function bayesianSetup(
  candles: Candle[],
  patternBias: Bias,
  techBias: Bias,
  rvolLast: number | null,
  aboveVwap: boolean,
): { available: boolean; probability: number | null; note: string; bias: Bias } {
  if (candles.length < 80)
    return {
      available: false,
      probability: null,
      note: "Insufficient historical data for reliable Bayesian probability.",
      bias: "uncertain",
    };
  const horizon = 8;
  const c = candles;
  let succ = 0;
  let n = 0;
  for (let i = 40; i < c.length - horizon; i++) {
    const up = c[i].close >= c[i].open;
    let hit = false;
    const start = c[i].close;
    for (let k = 1; k <= horizon; k++) {
      if (up && c[i + k].high >= start * 1.004) {
        hit = true;
        break;
      }
      if (!up && c[i + k].low <= start * 0.996) {
        hit = true;
        break;
      }
    }
    n += 1;
    if (hit) succ += 1;
  }
  if (n < 25)
    return {
      available: false,
      probability: null,
      note: "Insufficient historical data for reliable Bayesian probability.",
      bias: "uncertain",
    };
  let prior = succ / n;
  const evid: number[] = [];
  evid.push(patternBias === "bullish" ? 0.62 : patternBias === "bearish" ? 0.38 : 0.5);
  evid.push(techBias === "bullish" ? 0.6 : techBias === "bearish" ? 0.4 : 0.5);
  evid.push(rvolLast != null && rvolLast > 1.2 ? 0.58 : 0.48);
  evid.push(aboveVwap ? 0.57 : 0.43);
  let odds = prior / Math.max(1e-6, 1 - prior);
  for (const p of evid) {
    const lr = p / Math.max(1e-6, 1 - p);
    odds *= lr;
  }
  const post = odds / (1 + odds);
  const bias: Bias = post >= 0.55 ? "bullish" : post <= 0.45 ? "bearish" : "neutral";
  return {
    available: true,
    probability: post,
    note: `Prior from ${n} comparable bars on this symbol. Updated with trend, volume, VWAP and pattern.`,
    bias,
  };
}

function trainLogistic(X: number[][], y: number[]): number[] {
  const p = X[0].length;
  const w = Array(p).fill(0);
  const lr = 0.08;
  const n = X.length;
  for (let it = 0; it < 80; it++) {
    const grad = Array(p).fill(0);
    for (let i = 0; i < n; i++) {
      let z = 0;
      for (let j = 0; j < p; j++) z += w[j] * X[i][j];
      const pred = sigmoid(z);
      const err = pred - y[i];
      for (let j = 0; j < p; j++) grad[j] += err * X[i][j];
    }
    for (let j = 0; j < p; j++) w[j] -= (lr * grad[j]) / n;
  }
  return w;
}

export function regressionModel(candles: Candle[]): {
  bias: Bias;
  available: boolean;
  range: { low: number; high: number } | null;
  confidence: number;
  features: string;
  note: string;
} {
  const cache = featuresAll(candles);
  const rows: number[][] = [];
  const y: number[] = [];
  for (let i = 40; i < candles.length - 1; i++) {
    const f = cache[i];
    if (!f) continue;
    rows.push(f);
    y.push(candles[i + 1].close / candles[i].close - 1);
  }
  if (rows.length < 40)
    return {
      bias: "uncertain",
      available: false,
      range: null,
      confidence: 0,
      features: "",
      note: "Insufficient data for regression.",
    };
  const split = Math.floor(rows.length * 0.8);
  const w = ridge(rows.slice(0, split), y.slice(0, split), 1.5);
  if (!w)
    return {
      bias: "uncertain",
      available: false,
      range: null,
      confidence: 0,
      features: "",
      note: "Regression did not converge.",
    };
  let sse = 0;
  let sst = 0;
  const yv = y.slice(split);
  const my = mean(yv);
  for (let i = split; i < rows.length; i++) {
    const pred = sum(rows[i].map((x, j) => x * w[j]));
    sse += (pred - y[i]) ** 2;
    sst += (y[i] - my) ** 2;
  }
  const r2 = sst === 0 ? 0 : clamp(1 - sse / sst, 0, 1);
  const lastF = cache[candles.length - 1];
  if (!lastF)
    return {
      bias: "uncertain",
      available: false,
      range: null,
      confidence: 0,
      features: "",
      note: "Insufficient data for regression.",
    };
  const predRet = sum(lastF.map((x, j) => x * w[j]));
  const resid = stdev(y.slice(0, split).map((yi, i) => yi - sum(rows[i].map((x, j) => x * w[j]))));
  const px = candles[candles.length - 1].close;
  const names = ["int", "ret1", "ret5", "rvol", "vwap", "ema20", "ema50", "rsi", "macd", "atr", "tod"];
  const imp = w
    .map((v, i) => ({ n: names[i], a: Math.abs(v) }))
    .sort((a, b) => b.a - a.a)
    .slice(1, 4)
    .map((x) => x.n)
    .join(", ");
  return {
    bias: predRet > 0.0004 ? "bullish" : predRet < -0.0004 ? "bearish" : "neutral",
    available: true,
    range: { low: px * (1 + predRet - resid), high: px * (1 + predRet + resid) },
    confidence: r2,
    features: imp,
    note: `Ridge regression on this symbol. Validation R² ${r2.toFixed(2)}. Not a price guarantee.`,
  };
}

export function mlTargetVsSl(
  candles: Candle[],
  t1Dist: number,
  slDist: number,
): { available: boolean; t1: number | null; sl: number | null; note: string; bias: Bias } {
  if (candles.length < 90 || t1Dist <= 0 || slDist <= 0)
    return {
      available: false,
      t1: null,
      sl: null,
      note: "Insufficient historical data to train the classification model.",
      bias: "uncertain",
    };
  const cache = featuresAll(candles);
  const X: number[][] = [];
  const y: number[] = [];
  const horizon = 12;
  for (let i = 40; i < candles.length - horizon; i++) {
    const f = cache[i];
    if (!f) continue;
    const entry = candles[i].close;
    const t1 = entry + t1Dist;
    const sl = entry - slDist;
    let label: number | null = null;
    for (let k = 1; k <= horizon; k++) {
      if (candles[i + k].low <= sl) {
        label = 0;
        break;
      }
      if (candles[i + k].high >= t1) {
        label = 1;
        break;
      }
    }
    if (label == null) continue;
    X.push(f);
    y.push(label);
  }
  if (X.length < 40)
    return {
      available: false,
      t1: null,
      sl: null,
      note: "Insufficient labelled outcomes for Target-before-SL model.",
      bias: "uncertain",
    };
  const split = Math.floor(X.length * 0.75);
  const w = trainLogistic(X.slice(0, split), y.slice(0, split));
  let hit = 0;
  for (let i = split; i < X.length; i++) {
    const z = sum(X[i].map((x, j) => x * w[j]));
    const pred = sigmoid(z) >= 0.5 ? 1 : 0;
    if (pred === y[i]) hit += 1;
  }
  const acc = (X.length - split) > 0 ? hit / (X.length - split) : 0;
  const lastF = cache[candles.length - 1];
  if (!lastF)
    return {
      available: false,
      t1: null,
      sl: null,
      note: "Insufficient historical data to train the classification model.",
      bias: "uncertain",
    };
  const p = sigmoid(sum(lastF.map((x, j) => x * w[j])));
  if (acc < 0.52)
    return {
      available: false,
      t1: null,
      sl: null,
      note: "Model did not validate above chance on this sample. Probability withheld.",
      bias: "uncertain",
    };
  return {
    available: true,
    t1: p,
    sl: 1 - p,
    note: `Logistic model walk-forward on ${X.length} labelled bars. Validation accuracy ${(acc * 100).toFixed(0)}%.`,
    bias: p >= 0.55 ? "bullish" : p <= 0.45 ? "bearish" : "neutral",
  };
}

export function verdict(
  id: string,
  name: string,
  bias: Bias,
  available: boolean,
  summary: string,
  extra?: ModelVerdict["extra"],
  confidence?: number,
  unavailableReason?: string,
): ModelVerdict {
  return { id, name, bias, available, summary, extra, confidence, unavailableReason };
}
