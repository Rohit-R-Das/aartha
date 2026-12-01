import type { Candle } from "./types";
import { hash32, mulberry32 } from "./math";
import { timeframeSeconds } from "./market-hours";

function seedPrice(symbol: string): number {
  const h = hash32(symbol);
  const bucket = h % 5;
  const bases = [18, 42, 145, 780, 1850];
  const jitter = ((h >>> 8) % 1000) / 1000;
  return bases[bucket] * (0.7 + jitter * 0.6);
}

export function demoSeries(
  symbol: string,
  timeframe: string,
  bars = 320,
  now = Date.now(),
): Candle[] {
  const sec = timeframeSeconds(timeframe);
  const rnd = mulberry32(hash32(`${symbol}|${timeframe}|${Math.floor(now / 86400000)}`));
  let price = seedPrice(symbol);
  const out: Candle[] = [];
  const start = Math.floor(now / 1000) - bars * sec;
  let volBase = 40_000 + (hash32(symbol) % 200_000);
  if (price < 50) volBase *= 8;
  for (let i = 0; i < bars; i++) {
    const t = start + i * sec;
    const drift = (rnd() - 0.49) * 0.004;
    const shock = rnd() < 0.03 ? (rnd() - 0.5) * 0.02 : 0;
    const ret = drift + shock;
    const open = price;
    const close = Math.max(0.5, open * (1 + ret));
    const wick = Math.abs(ret) + 0.001 + rnd() * 0.004;
    const high = Math.max(open, close) * (1 + wick * 0.6);
    const low = Math.min(open, close) * (1 - wick * 0.6);
    const vol = Math.round(volBase * (0.4 + rnd() * 1.6) * (1 + Math.abs(ret) * 12));
    out.push({
      time: t,
      open: +open.toFixed(2),
      high: +high.toFixed(2),
      low: +low.toFixed(2),
      close: +close.toFixed(2),
      volume: vol,
    });
    price = close;
  }
  return out;
}

export function demoQuoteFromSeries(
  symbol: string,
  name: string,
  yahoo: string,
  candles: Candle[],
): {
  symbol: string;
  yahoo: string;
  name: string;
  price: number;
  change: number;
  changePct: number;
  volume: number;
  dayHigh: number;
  dayLow: number;
  prevClose: number;
  dayOpen: number;
  updatedAt: number;
} {
  const last = candles[candles.length - 1];
  const prev = candles[Math.max(0, candles.length - 40)] ?? last;
  const slice = candles.slice(-30);
  return {
    symbol,
    yahoo,
    name,
    price: last.close,
    change: last.close - prev.close,
    changePct: prev.close ? ((last.close - prev.close) / prev.close) * 100 : 0,
    volume: slice.reduce((s, c) => s + c.volume, 0),
    dayHigh: Math.max(...slice.map((c) => c.high)),
    dayLow: Math.min(...slice.map((c) => c.low)),
    prevClose: prev.close,
    dayOpen: slice[0]?.open ?? last.open,
    updatedAt: last.time,
  };
}
