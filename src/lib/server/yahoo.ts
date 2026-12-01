import type { Candle, Quote, Timeframe } from "@/lib/aartha/types";
import { sanitizeCandles, sanitizeUnix, timeframeSeconds } from "@/lib/aartha/market-hours";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

type CacheEntry<T> = { exp: number; val: T };
const cache = new Map<string, CacheEntry<unknown>>();

function getCache<T>(key: string): T | null {
  const hit = cache.get(key);
  if (!hit || hit.exp < Date.now()) return null;
  return hit.val as T;
}
function setCache<T>(key: string, val: T, ttl = 20_000) {
  cache.set(key, { exp: Date.now() + ttl, val });
}

async function yahooJson(url: string): Promise<unknown> {
  const cached = getCache<unknown>(url);
  if (cached) return cached;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`yahoo ${res.status}`);
    const json = await res.json();
    setCache(url, json, 18_000);
    return json;
  } finally {
    clearTimeout(t);
  }
}

export function tfToYahoo(tf: Timeframe): { interval: string; range: string; resample?: number } {
  switch (tf) {
    case "1m":
      return { interval: "1m", range: "1d" };
    case "3m":
      return { interval: "1m", range: "5d", resample: 180 };
    case "5m":
      return { interval: "5m", range: "5d" };
    case "10m":
      return { interval: "5m", range: "1mo", resample: 600 };
    case "15m":
      return { interval: "15m", range: "1mo" };
    case "30m":
      return { interval: "30m", range: "1mo" };
    case "1H":
      return { interval: "60m", range: "3mo" };
    case "4H":
      return { interval: "60m", range: "6mo", resample: 14400 };
    default:
      return { interval: "1d", range: "1y" };
  }
}

export function resample(candles: Candle[], bucketSec: number): Candle[] {
  const out: Candle[] = [];
  let cur: Candle | null = null;
  let bucket = -1;
  for (const c of candles) {
    const b = Math.floor(c.time / bucketSec) * bucketSec;
    if (!cur || b !== bucket) {
      if (cur) out.push(cur);
      bucket = b;
      cur = { time: b, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume };
    } else {
      cur.high = Math.max(cur.high, c.high);
      cur.low = Math.min(cur.low, c.low);
      cur.close = c.close;
      cur.volume += c.volume;
    }
  }
  if (cur) out.push(cur);
  return out;
}

type ChartResult = {
  meta: {
    symbol: string;
    shortName?: string;
    longName?: string;
    regularMarketPrice?: number;
    regularMarketChangePercent?: number;
    regularMarketVolume?: number;
    regularMarketDayHigh?: number;
    regularMarketDayLow?: number;
    previousClose?: number;
    chartPreviousClose?: number;
    regularMarketTime?: number;
  };
  timestamp?: number[];
  indicators?: {
    quote?: Array<{
      open?: Array<number | null>;
      high?: Array<number | null>;
      low?: Array<number | null>;
      close?: Array<number | null>;
      volume?: Array<number | null>;
    }>;
  };
};

function parseCandles(result: ChartResult): Candle[] {
  const ts = result.timestamp ?? [];
  const q = result.indicators?.quote?.[0];
  if (!q) return [];
  const opens = q.open ?? q.close ?? [];
  const highs = q.high ?? q.close ?? [];
  const lows = q.low ?? q.close ?? [];
  const closes = q.close ?? [];
  const vols = q.volume ?? [];
  const out: Candle[] = [];
  for (let i = 0; i < ts.length; i++) {
    const c = closes[i];
    if (c == null) continue;
    const o = opens[i] ?? c;
    const h = highs[i] ?? Math.max(o, c);
    const l = lows[i] ?? Math.min(o, c);
    out.push({
      time: sanitizeUnix(ts[i]) ?? ts[i],
      open: o,
      high: Math.max(o, c, h),
      low: Math.min(o, c, l),
      close: c,
      volume: vols[i] ?? 0,
    });
  }
  return sanitizeCandles(out);
}

export function quoteFromMeta(
  symbol: string,
  yahoo: string,
  name: string,
  meta: ChartResult["meta"],
  candles: Candle[],
): Quote {
  const last = candles[candles.length - 1];
  const price = meta.regularMarketPrice ?? last?.close ?? 0;
  const prev = meta.previousClose ?? meta.chartPreviousClose ?? last?.open ?? price;
  const chg = price - prev;
  const chgPct = meta.regularMarketChangePercent ?? (prev ? (chg / prev) * 100 : 0);
  return {
    symbol,
    yahoo,
    name: meta.shortName ?? meta.longName ?? name,
    price,
    change: chg,
    changePct: chgPct,
    volume: meta.regularMarketVolume || candles.reduce((s, c) => s + c.volume, 0),
    dayHigh: meta.regularMarketDayHigh ?? last?.high ?? price,
    dayLow: meta.regularMarketDayLow ?? last?.low ?? price,
    prevClose: prev,
    dayOpen: candles[0]?.open ?? price,
    updatedAt: meta.regularMarketTime ?? last?.time ?? Math.floor(Date.now() / 1000),
  };
}

export async function fetchChart(yahoo: string, tf: Timeframe): Promise<{ candles: Candle[]; meta: ChartResult["meta"] }> {
  const { interval, range, resample: bucket } = tfToYahoo(tf);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahoo)}?interval=${interval}&range=${range}&includePrePost=false`;
  const json = (await yahooJson(url)) as { chart?: { result?: ChartResult[] | null; error?: { description?: string } | null } };
  const result = json.chart?.result?.[0];
  if (!result) throw new Error(json.chart?.error?.description ?? "No chart");
  let candles = parseCandles(result);
  if (bucket) candles = resample(candles, bucket);
  return { candles, meta: result.meta };
}

export async function fetchDaily(yahoo: string): Promise<Candle[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahoo)}?interval=1d&range=6mo`;
  const json = (await yahooJson(url)) as { chart?: { result?: ChartResult[] | null } };
  const result = json.chart?.result?.[0];
  if (!result) return [];
  return parseCandles(result);
}

type SparkResp = {
  spark?: {
    result?: Array<{
      symbol: string;
      response?: ChartResult[];
    }>;
  };
};

export async function fetchSparks(yahoos: string[]): Promise<Map<string, { meta: ChartResult["meta"]; candles: Candle[] }>> {
  const out = new Map<string, { meta: ChartResult["meta"]; candles: Candle[] }>();
  const chunks: string[][] = [];
  for (let i = 0; i < yahoos.length; i += 12) chunks.push(yahoos.slice(i, i + 12));
  for (const chunk of chunks) {
    const url = `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${chunk.map(encodeURIComponent).join(",")}&range=1d&interval=5m`;
    try {
      const json = (await yahooJson(url)) as SparkResp;
      for (const row of json.spark?.result ?? []) {
        try {
          const resp = row.response?.[0];
          if (!resp?.meta) continue;
          out.set(row.symbol, { meta: resp.meta, candles: parseCandles(resp) });
        } catch {
          /* skip symbol */
        }
      }
    } catch {
      /* skip chunk */
    }
  }
  return out;
}

export { timeframeSeconds };
