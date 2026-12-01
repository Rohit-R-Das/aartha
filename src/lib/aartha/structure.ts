import type { Candle, FibSet, SwingPoint, WaveCount } from "./types";
import { last } from "./indicators";
import { atr } from "./indicators";
import { istDateKey } from "./market-hours";

export function zigzag(candles: Candle[], minPct: number): SwingPoint[] {
  if (candles.length < 5) return [];
  const swings: SwingPoint[] = [];
  let dir: "up" | "down" = candles[1].close >= candles[0].close ? "up" : "down";
  let ext = 0;
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const p = candles[ext];
    if (dir === "up") {
      if (c.high >= p.high) ext = i;
      else if ((p.high - c.low) / p.high >= minPct) {
        swings.push({ index: ext, time: p.time, price: p.high, kind: "high" });
        dir = "down";
        ext = i;
      }
    } else {
      if (c.low <= p.low) ext = i;
      else if ((c.high - p.low) / p.low >= minPct) {
        swings.push({ index: ext, time: p.time, price: p.low, kind: "low" });
        dir = "up";
        ext = i;
      }
    }
  }
  const lastC = candles[ext];
  swings.push({
    index: ext,
    time: lastC.time,
    price: dir === "up" ? lastC.high : lastC.low,
    kind: dir === "up" ? "high" : "low",
  });
  return swings;
}

export function dowStructure(swings: SwingPoint[]): {
  structure: "Bullish" | "Bearish" | "Sideways";
  last: string;
  reversal: boolean;
} {
  const highs = swings.filter((s) => s.kind === "high");
  const lows = swings.filter((s) => s.kind === "low");
  if (highs.length < 2 || lows.length < 2)
    return { structure: "Sideways", last: "Insufficient swings", reversal: false };
  const h1 = highs[highs.length - 2];
  const h2 = highs[highs.length - 1];
  const l1 = lows[lows.length - 2];
  const l2 = lows[lows.length - 1];
  const hh = h2.price > h1.price;
  const hl = l2.price > l1.price;
  const lh = h2.price < h1.price;
  const ll = l2.price < l1.price;
  let last = "";
  if (hh) last += "Higher high. ";
  else last += "Lower high. ";
  if (hl) last += "Higher low.";
  else last += "Lower low.";
  let structure: "Bullish" | "Bearish" | "Sideways" = "Sideways";
  if (hh && hl) structure = "Bullish";
  else if (lh && ll) structure = "Bearish";
  const reversal = (structure === "Bullish" && ll) || (structure === "Bearish" && hh);
  return { structure, last: last.trim(), reversal };
}

const FIB_RETR = [0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIB_EXT = [1.272, 1.618];

export function fibonacci(swings: SwingPoint[]): FibSet | null {
  if (swings.length < 2) return null;
  const a = swings[swings.length - 2];
  const b = swings[swings.length - 1];
  const hi = Math.max(a.price, b.price);
  const lo = Math.min(a.price, b.price);
  if (hi - lo < 1e-6) return null;
  const direction: "up" | "down" = b.kind === "high" ? "up" : "down";
  const levels: { label: string; price: number }[] = [];
  for (const r of FIB_RETR) {
    const price = direction === "up" ? hi - (hi - lo) * r : lo + (hi - lo) * r;
    levels.push({ label: `${(r * 100).toFixed(1)}%`, price });
  }
  for (const r of FIB_EXT) {
    const price = direction === "up" ? hi + (hi - lo) * (r - 1) : lo - (hi - lo) * (r - 1);
    levels.push({ label: `${(r * 100).toFixed(1)}% ext`, price });
  }
  return { swingHigh: hi, swingLow: lo, direction, levels };
}

export function elliottCandidate(swings: SwingPoint[]): WaveCount {
  const empty: WaveCount = {
    label: "Elliott Wave count uncertain.",
    confidence: 0,
    points: [],
    invalidation: null,
    uncertain: true,
  };
  if (swings.length < 6) return empty;
  const last5 = swings.slice(-5);
  const prices = last5.map((s) => s.price);
  const w = (i: number, j: number) => Math.abs(prices[j] - prices[i]);
  const impulseUp =
    last5[0].kind === "low" &&
    last5[1].kind === "high" &&
    last5[2].kind === "low" &&
    last5[3].kind === "high" &&
    last5[4].kind === "low";
  const impulseDn =
    last5[0].kind === "high" &&
    last5[1].kind === "low" &&
    last5[2].kind === "high" &&
    last5[3].kind === "low" &&
    last5[4].kind === "high";

  const checkImpulse = (up: boolean): WaveCount | null => {
    const p = last5;
    const w1 = w(0, 1);
    const w2 = w(1, 2);
    const w3 = w(2, 3);
    const w4 = w(3, 4);
    if (w1 <= 0) return null;
    const retr2 = w2 / w1;
    if (retr2 >= 1) return null;
    if (up && p[2].price < p[0].price) return null;
    if (!up && p[2].price > p[0].price) return null;
    const shortest = Math.min(w1, w3, w4);
    if (w3 === shortest && w3 < w1 && w3 < w4) return null;
    if (up && p[4].price <= p[1].price) return null;
    if (!up && p[4].price >= p[1].price) return null;
    let conf = 0.45;
    if (w3 > w1) conf += 0.15;
    if (retr2 > 0.38 && retr2 < 0.79) conf += 0.15;
    if (w4 < w3) conf += 0.1;
    const labels = ["1", "2", "3", "4", "5"];
    const points = last5.map((s, i) => ({
      label: labels[i] ?? String(i + 1),
      time: s.time,
      price: s.price,
    }));
    points[4] = { ...points[4], label: "4" };
    return {
      label: up ? "Candidate impulse (bullish) — wave 4 in progress" : "Candidate impulse (bearish) — wave 4 in progress",
      confidence: Math.min(0.82, conf),
      points,
      invalidation: up ? p[0].price : p[0].price,
      alternative: "Could also be an A-B-C correction. Do not force the count.",
      uncertain: conf < 0.55,
    };
  };

  const abc = swings.slice(-3);
  if (abc.length === 3) {
    const [a, b, c] = abc;
    const zigzagLike =
      (a.kind === "high" && b.kind === "low" && c.kind === "high") ||
      (a.kind === "low" && b.kind === "high" && c.kind === "low");
    if (zigzagLike) {
      const retr = Math.abs(b.price - a.price) / Math.max(Math.abs(c.price - b.price), 1e-9);
      if (retr > 0.2 && retr < 3) {
        return {
          label: "Possible A-B-C correction",
          confidence: 0.42,
          points: abc.map((s, i) => ({ label: ["A", "B", "C"][i], time: s.time, price: s.price })),
          invalidation: a.price,
          alternative: "Impulse count not confirmed.",
          uncertain: true,
        };
      }
    }
  }

  return checkImpulse(impulseUp) ?? checkImpulse(impulseDn) ?? empty;
}

export function nearestLevels(
  candles: Candle[],
  swings: SwingPoint[],
  price: number,
): { support: number | null; resistance: number | null } {
  const lows = swings.filter((s) => s.kind === "low").map((s) => s.price);
  const highs = swings.filter((s) => s.kind === "high").map((s) => s.price);
  const support = lows.filter((p) => p < price * 0.999).sort((a, b) => b - a)[0] ?? null;
  const resistance = highs.filter((p) => p > price * 1.001).sort((a, b) => a - b)[0] ?? null;
  if (candles.length < 5) return { support, resistance };
  return { support, resistance };
}

export function sessionStats(candles: Candle[], todayKey: string): {
  dayHigh: number | null;
  dayLow: number | null;
  orh: number | null;
  orl: number | null;
  pdh: number | null;
  pdl: number | null;
} {
  const today = candles.filter((c) => istDateKey(c.time) === todayKey);
  const prior = candles.filter((c) => {
    const key = istDateKey(c.time);
    return key !== "invalid" && key < todayKey;
  });
  const priorByDay = new Map<string, Candle[]>();
  for (const c of prior) {
    const key = istDateKey(c.time);
    const arr = priorByDay.get(key) ?? [];
    arr.push(c);
    priorByDay.set(key, arr);
  }
  const lastDay = [...priorByDay.keys()].sort().pop();
  const pd = lastDay ? priorByDay.get(lastDay) ?? [] : [];
  const opening = today.slice(0, 3);
  return {
    dayHigh: today.length ? Math.max(...today.map((c) => c.high)) : null,
    dayLow: today.length ? Math.min(...today.map((c) => c.low)) : null,
    orh: opening.length ? Math.max(...opening.map((c) => c.high)) : null,
    orl: opening.length ? Math.min(...opening.map((c) => c.low)) : null,
    pdh: pd.length ? Math.max(...pd.map((c) => c.high)) : null,
    pdl: pd.length ? Math.min(...pd.map((c) => c.low)) : null,
  };
}

export function atrPct(candles: Candle[]): number | null {
  const a = last(atr(candles, 14));
  const px = candles[candles.length - 1]?.close;
  if (a == null || !px) return null;
  return (a / px) * 100;
}
