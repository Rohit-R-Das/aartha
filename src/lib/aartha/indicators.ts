import type { Bias, Candle } from "./types";
import { isNum, lastFinite, mean, stdev } from "./math";
import { istDateKey } from "./market-hours";

export function ema(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = Array(values.length).fill(null);
  if (period <= 1 || values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = mean(values.slice(0, period));
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function sma(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = Array(values.length).fill(null);
  let s = 0;
  for (let i = 0; i < values.length; i++) {
    s += values[i];
    if (i >= period) s -= values[i - period];
    if (i >= period - 1) out[i] = s / period;
  }
  return out;
}

export function rsiWilder(closes: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = Array(closes.length).fill(null);
  if (closes.length < period + 1) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  gain /= period;
  loss /= period;
  out[period] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    gain = (gain * (period - 1) + Math.max(d, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}

export function atr(candles: Candle[], period = 14): Array<number | null> {
  const tr: number[] = [candles[0] ? candles[0].high - candles[0].low : 0];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const p = candles[i - 1].close;
    tr.push(Math.max(c.high - c.low, Math.abs(c.high - p), Math.abs(c.low - p)));
  }
  return ema(tr, period);
}

export function macd(closes: number[]): {
  macd: Array<number | null>;
  signal: Array<number | null>;
  hist: Array<number | null>;
} {
  const e12 = ema(closes, 12);
  const e26 = ema(closes, 26);
  const line: Array<number | null> = closes.map((_, i) =>
    isNum(e12[i]) && isNum(e26[i]) ? (e12[i] as number) - (e26[i] as number) : null,
  );
  const compact = line.map((v) => v ?? 0);
  const sigRaw = ema(compact, 9);
  const signal: Array<number | null> = line.map((v, i) => (v == null || sigRaw[i] == null ? null : sigRaw[i]));
  const hist: Array<number | null> = line.map((v, i) =>
    v == null || signal[i] == null ? null : v - (signal[i] as number),
  );
  return { macd: line, signal, hist };
}

export function bollinger(
  closes: number[],
  period = 20,
  k = 2,
): { mid: Array<number | null>; upper: Array<number | null>; lower: Array<number | null> } {
  const mid = sma(closes, period);
  const upper: Array<number | null> = Array(closes.length).fill(null);
  const lower: Array<number | null> = Array(closes.length).fill(null);
  for (let i = period - 1; i < closes.length; i++) {
    const slice = closes.slice(i - period + 1, i + 1);
    const sd = stdev(slice, 0);
    const m = mid[i];
    if (m == null) continue;
    upper[i] = m + k * sd;
    lower[i] = m - k * sd;
  }
  return { mid, upper, lower };
}

export function adx(candles: Candle[], period = 14): Array<number | null> {
  const n = candles.length;
  const plusDM: number[] = [0];
  const minusDM: number[] = [0];
  const tr: number[] = [candles[0] ? candles[0].high - candles[0].low : 0];
  for (let i = 1; i < n; i++) {
    const up = candles[i].high - candles[i - 1].high;
    const down = candles[i - 1].low - candles[i].low;
    plusDM.push(up > down && up > 0 ? up : 0);
    minusDM.push(down > up && down > 0 ? down : 0);
    const p = candles[i - 1].close;
    const c = candles[i];
    tr.push(Math.max(c.high - c.low, Math.abs(c.high - p), Math.abs(c.low - p)));
  }
  const smTR = ema(tr, period);
  const smP = ema(plusDM, period);
  const smM = ema(minusDM, period);
  const dx: number[] = smTR.map((trv, i) => {
    if (!isNum(trv) || trv === 0 || smP[i] == null || smM[i] == null) return 0;
    const pdi = (100 * (smP[i] as number)) / trv;
    const mdi = (100 * (smM[i] as number)) / trv;
    const s = pdi + mdi;
    return s === 0 ? 0 : (100 * Math.abs(pdi - mdi)) / s;
  });
  return ema(dx, period);
}

export function vwapSession(candles: Candle[]): Array<number | null> {
  const out: Array<number | null> = Array(candles.length).fill(null);
  let key = "";
  let pv = 0;
  let vol = 0;
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const k = istDateKey(c.time);
    if (k !== key) {
      key = k;
      pv = 0;
      vol = 0;
    }
    const tp = (c.high + c.low + c.close) / 3;
    pv += tp * c.volume;
    vol += c.volume;
    out[i] = vol > 0 ? pv / vol : tp;
  }
  return out;
}

export function rvol(candles: Candle[], period = 20): Array<number | null> {
  const vols = candles.map((c) => c.volume);
  const avg = sma(vols, period);
  return vols.map((v, i) => (avg[i] && avg[i]! > 0 ? v / avg[i]! : null));
}

export function sessionVolumeVsPrior(candles: Candle[]): number | null {
  if (candles.length < 40) return null;
  const lastKey = istDateKey(candles[candles.length - 1].time);
  const byDay = new Map<string, number>();
  for (const c of candles) {
    const k = istDateKey(c.time);
    byDay.set(k, (byDay.get(k) ?? 0) + c.volume);
  }
  const today = byDay.get(lastKey) ?? 0;
  const prior = [...byDay.entries()].filter(([k]) => k !== lastKey).map(([, v]) => v);
  if (!prior.length || today === 0) return null;
  const m = mean(prior);
  return m > 0 ? today / m : null;
}

export function typical(c: Candle): number {
  return (c.high + c.low + c.close) / 3;
}

export function lastOf<T>(xs: T[]): T | undefined {
  return xs[xs.length - 1];
}

export function indicatorBias(name: string, value: number | null, price?: number): Bias {
  if (value == null) return "uncertain";
  switch (name) {
    case "rsi":
      if (value >= 60) return "bullish";
      if (value <= 40) return "bearish";
      return "neutral";
    case "adx":
      if (value >= 25) return "bullish";
      if (value < 15) return "neutral";
      return "neutral";
    case "macd":
      return value > 0 ? "bullish" : value < 0 ? "bearish" : "neutral";
    case "vwap":
    case "ema":
      if (price == null) return "neutral";
      if (price > value * 1.001) return "bullish";
      if (price < value * 0.999) return "bearish";
      return "neutral";
    default:
      return "neutral";
  }
}

export function last(xs: Array<number | null | undefined>): number | null {
  return lastFinite(xs);
}
