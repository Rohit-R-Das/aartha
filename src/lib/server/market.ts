import { createServerFn } from "@tanstack/react-start";
import type {
  Analysis,
  Candle,
  ChartPayload,
  DataMode,
  IndexTick,
  MarketOverview,
  OpportunityRow,
  Quote,
  Timeframe,
} from "@/lib/aartha/types";
import { DEFAULT_SETTINGS } from "@/lib/aartha/types";
import {
  BY_SYMBOL,
  INDEX_YAHOO,
  LOW_SYMBOLS,
  NIFTY_SYMBOLS,
  SCAN_SYMBOLS,
  findStock,
  peersOf,
  unknownStock,
} from "@/lib/aartha/universe";
import { demoQuoteFromSeries, demoSeries } from "@/lib/aartha/demo-series";
import { marketSession, sanitizeCandles } from "@/lib/aartha/market-hours";
import { analyseStock } from "@/lib/aartha/analysis";
import { toOpportunity } from "@/lib/aartha/engines";
import { fetchChart, fetchSparks, quoteFromMeta } from "./yahoo";
import { walkForward, type BacktestResult } from "@/lib/aartha/backtest";

function emptyMarket(mode: DataMode): MarketOverview {
  return {
    dataMode: mode,
    session: marketSession(),
    updatedAt: Math.floor(Date.now() / 1000),
    indices: [],
    advances: 0,
    declines: 0,
    unchanged: 0,
    breadthSample: 0,
    regime: "Sideways",
    regimeNote: mode === "lost" ? "Data connection lost." : "Waiting for index data.",
    quotes: [],
  };
}

function regimeFromIndices(idx: IndexTick[]): MarketOverview["regime"] {
  const nifty = idx.find((i) => i.key === "nifty");
  const vix = idx.find((i) => i.key === "vix");
  if (vix && vix.price >= 18) return "High Volatility";
  if (vix && vix.price <= 12 && nifty && Math.abs(nifty.changePct) < 0.25) return "Low Volatility";
  if (nifty && nifty.changePct > 0.45) return "Bullish Trend";
  if (nifty && nifty.changePct < -0.45) return "Bearish Trend";
  if (nifty && Math.abs(nifty.changePct) < 0.2) return "Sideways";
  return nifty && nifty.changePct > 0 ? "Momentum Expansion" : "Momentum Weakening";
}

async function loadIndices(): Promise<{ ticks: IndexTick[]; mode: DataMode }> {
  const specs: Array<{ key: IndexTick["key"]; yahoo: string; name: string }> = [
    { key: "nifty", yahoo: INDEX_YAHOO.nifty, name: "NIFTY 50" },
    { key: "banknifty", yahoo: INDEX_YAHOO.banknifty, name: "BANK NIFTY" },
    { key: "finnifty", yahoo: INDEX_YAHOO.finnifty, name: "FINNIFTY" },
    { key: "vix", yahoo: INDEX_YAHOO.vix, name: "INDIA VIX" },
  ];
  const ticks: IndexTick[] = [];
  try {
    const spark = await fetchSparks(specs.map((s) => s.yahoo));
    for (const s of specs) {
      const row = spark.get(s.yahoo);
      if (!row) continue;
      const q = quoteFromMeta(s.key, s.yahoo, s.name, row.meta, row.candles);
      ticks.push({
        key: s.key,
        symbol: s.yahoo,
        name: s.name,
        price: q.price,
        change: q.change,
        changePct: q.changePct,
      });
    }
    if (ticks.length >= 2) return { ticks, mode: "delayed" };
  } catch {
    /* demo */
  }
  return {
    ticks: [
      { key: "nifty", symbol: INDEX_YAHOO.nifty, name: "NIFTY 50", price: 23670, change: -109, changePct: -0.46 },
      { key: "banknifty", symbol: INDEX_YAHOO.banknifty, name: "BANK NIFTY", price: 56914, change: -174, changePct: -0.3 },
      { key: "finnifty", symbol: INDEX_YAHOO.finnifty, name: "FINNIFTY", price: 25777, change: -158, changePct: -0.61 },
      { key: "vix", symbol: INDEX_YAHOO.vix, name: "INDIA VIX", price: 11.16, change: 0, changePct: -0.05 },
    ],
    mode: "demo",
  };
}

async function quotesFor(symbols: string[]): Promise<{ quotes: Quote[]; mode: DataMode }> {
  const infos = symbols.map((s) => findStock(s) ?? unknownStock(s));
  try {
    const spark = await fetchSparks(infos.map((i) => i.yahoo));
    const quotes: Quote[] = [];
    for (const info of infos) {
      const row = spark.get(info.yahoo);
      if (!row) continue;
      quotes.push(quoteFromMeta(info.symbol, info.yahoo, info.name, row.meta, row.candles));
    }
    if (quotes.length) return { quotes, mode: "delayed" };
  } catch {
    /* demo */
  }
  const quotes = infos.map((info) => {
    const series = demoSeries(info.symbol, "5m", 80);
    return demoQuoteFromSeries(info.symbol, info.name, info.yahoo, series);
  });
  return { quotes, mode: "demo" };
}

async function buildLightMarket(): Promise<MarketOverview> {
  try {
    const { ticks, mode } = await loadIndices();
    return {
      dataMode: mode,
      session: marketSession(),
      updatedAt: Math.floor(Date.now() / 1000),
      indices: ticks,
      advances: 0,
      declines: 0,
      unchanged: 0,
      breadthSample: 0,
      regime: regimeFromIndices(ticks),
      regimeNote: mode === "demo" ? "Index tape is demo — not live." : "Index tape delayed.",
      quotes: [],
    };
  } catch {
    return emptyMarket("lost");
  }
}

async function buildMarketOverview(): Promise<MarketOverview> {
  try {
    const [{ ticks, mode: idxMode }, { quotes, mode: qMode }] = await Promise.all([
      loadIndices(),
      quotesFor(NIFTY_SYMBOLS),
    ]);
    const mode: DataMode =
      idxMode === "delayed" && qMode === "delayed" ? "delayed" : idxMode === "demo" && qMode === "demo" ? "demo" : "delayed";
    const advances = quotes.filter((q) => q.changePct > 0.05).length;
    const declines = quotes.filter((q) => q.changePct < -0.05).length;
    const unchanged = Math.max(0, quotes.length - advances - declines);
    return {
      dataMode: mode,
      session: marketSession(),
      updatedAt: Math.floor(Date.now() / 1000),
      indices: ticks,
      advances,
      declines,
      unchanged,
      breadthSample: quotes.length,
      regime: regimeFromIndices(ticks),
      regimeNote:
        mode === "demo"
          ? "Index tape is demo — not live."
          : `NIFTY sample ${quotes.length} names. ${advances} advancing / ${declines} declining.`,
      quotes,
    };
  } catch {
    return emptyMarket("lost");
  }
}

export const getMarketOverview = createServerFn({ method: "POST" }).handler(async () => buildMarketOverview());

export const getChart = createServerFn({ method: "POST" })
  .validator(
    (d: {
      symbol: string;
      timeframe: Timeframe;
      minAiScore?: number;
      minAgreement?: number;
      preferredMoveMin?: number;
      preferredMoveMax?: number;
    }) => d,
  )
  .handler(async ({ data }): Promise<ChartPayload> => loadChart(data));

async function loadChart(data: {
  symbol: string;
  timeframe: Timeframe;
  minAiScore?: number;
  minAgreement?: number;
  preferredMoveMin?: number;
  preferredMoveMax?: number;
}): Promise<ChartPayload> {
  const info = findStock(data.symbol) ?? unknownStock(data.symbol);
  const settings = {
    ...DEFAULT_SETTINGS,
    timeframe: data.timeframe,
    minAiScore: data.minAiScore ?? DEFAULT_SETTINGS.minAiScore,
    minAgreement: data.minAgreement ?? DEFAULT_SETTINGS.minAgreement,
    preferredMoveMin: data.preferredMoveMin ?? DEFAULT_SETTINGS.preferredMoveMin,
    preferredMoveMax: data.preferredMoveMax ?? DEFAULT_SETTINGS.preferredMoveMax,
  };
  const peerInfos = peersOf(info.symbol, 5);
  const [market, peerQuotes, chartPart] = await Promise.all([
    buildLightMarket(),
    quotesFor(peerInfos.map((p) => p.symbol)).catch(() => ({ quotes: [] as Quote[], mode: "demo" as DataMode })),
    fetchChart(info.yahoo, data.timeframe).catch(() => null),
  ]);
  const peers = peerQuotes.quotes;

  let candles: Candle[] = [];
  let quote: Quote;
  let dataMode: DataMode = "demo";

  if (chartPart && chartPart.candles.length >= 5) {
    candles = sanitizeCandles(chartPart.candles).slice(-240);
    quote = quoteFromMeta(info.symbol, info.yahoo, info.name, chartPart.meta, candles);
    dataMode = "delayed";
  } else {
    candles = sanitizeCandles(demoSeries(info.symbol, data.timeframe, 220));
    quote = demoQuoteFromSeries(info.symbol, info.name, info.yahoo, candles);
    dataMode = market.dataMode === "lost" ? "lost" : "demo";
  }

  let analysis: Analysis;
  try {
    analysis = analyseStock({
      symbol: info.symbol,
      name: info.name,
      sector: info.sector,
      timeframe: data.timeframe,
      dataMode,
      candles,
      quote,
      peers,
      market: { ...market, dataMode: dataMode === "lost" ? "lost" : market.dataMode },
      settings,
    });
  } catch {
    analysis = analyseStock({
      symbol: info.symbol,
      name: info.name,
      sector: info.sector,
      timeframe: data.timeframe,
      dataMode: "lost",
      candles: candles.slice(-40),
      quote,
      peers: [],
      market: emptyMarket("lost"),
      settings,
    });
  }

  return {
    symbol: info.symbol,
    yahoo: info.yahoo,
    name: info.name,
    sector: info.sector,
    timeframe: data.timeframe,
    dataMode,
    updatedAt: quote.updatedAt,
    quote,
    candles,
    daily: [],
    peers,
    market: { ...market, dataMode: dataMode === "lost" ? "lost" : market.dataMode },
    analysis,
  };
}

export const getBacktest = createServerFn({ method: "POST" })
  .validator(
    (d: { symbol: string; timeframe: Timeframe; slippage: number; costPerTrade: number; minScore: number }) => d,
  )
  .handler(async ({ data }): Promise<BacktestResult> => {
    const payload = await loadChart({ symbol: data.symbol, timeframe: data.timeframe, minAiScore: data.minScore });
    return walkForward(
      payload.candles,
      {
        symbol: payload.symbol,
        name: payload.name,
        sector: payload.sector,
        timeframe: data.timeframe,
        slippage: data.slippage,
        costPerTrade: data.costPerTrade,
        minScore: data.minScore,
      },
      (c) => ({
        ...payload.quote,
        price: c.close,
        updatedAt: c.time,
      }),
      payload.market,
    );
  });

export const getQuotes = createServerFn({ method: "POST" })
  .validator((d: { symbols: string[] }) => d)
  .handler(async ({ data }) => quotesFor(data.symbols));

export const getOpportunities = createServerFn({ method: "POST" }).handler(async (): Promise<OpportunityRow[]> => {
  const cached = (globalThis as unknown as { __aarthaOpps?: { exp: number; rows: OpportunityRow[] } }).__aarthaOpps;
  if (cached && cached.exp > Date.now()) return cached.rows;
  const market = await buildLightMarket();
  const rows: OpportunityRow[] = [];
  const list = SCAN_SYMBOLS.slice(0, 10);
  let cursor = 0;
  async function one(sym: string) {
    const info = BY_SYMBOL.get(sym);
    if (!info) return;
    try {
      const { candles, meta } = await fetchChart(info.yahoo, "5m");
      const quote = quoteFromMeta(info.symbol, info.yahoo, info.name, meta, candles);
      rows.push(
        toOpportunity(
          analyseStock({
            symbol: info.symbol,
            name: info.name,
            sector: info.sector,
            timeframe: "5m",
            dataMode: "delayed",
            candles,
            quote,
            peers: [],
            market,
            settings: DEFAULT_SETTINGS,
          }),
        ),
      );
    } catch {
      const candles = demoSeries(info.symbol, "5m", 200);
      const quote = demoQuoteFromSeries(info.symbol, info.name, info.yahoo, candles);
      rows.push(
        toOpportunity(
          analyseStock({
            symbol: info.symbol,
            name: info.name,
            sector: info.sector,
            timeframe: "5m",
            dataMode: "demo",
            candles,
            quote,
            peers: [],
            market,
            settings: DEFAULT_SETTINGS,
          }),
        ),
      );
    }
  }
  const workers = Array.from({ length: 3 }, async () => {
    while (cursor < list.length) {
      const idx = cursor++;
      await one(list[idx]);
    }
  });
  await Promise.all(workers);
  rows.sort((a, b) => b.masterScore - a.masterScore);
  (globalThis as unknown as { __aarthaOpps?: { exp: number; rows: OpportunityRow[] } }).__aarthaOpps = {
    exp: Date.now() + 45_000,
    rows,
  };
  return rows;
});

export const getLowPrice = createServerFn({ method: "POST" })
  .validator((d: { threshold: number }) => d)
  .handler(async ({ data }) => {
    const { quotes, mode } = await quotesFor([...new Set(LOW_SYMBOLS)]);
    return {
      mode,
      quotes: quotes.filter((q) => q.price > 0 && q.price <= data.threshold),
    };
  });
