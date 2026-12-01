import type {
  Analysis,
  Bias,
  Candle,
  ChartPayload,
  MarketOverview,
  Quote,
  RiskFlags,
  TechnicalReading,
  TimelineEvent,
  TradeStatus,
  UserSettings,
} from "./types";
import { DEFAULT_SETTINGS } from "./types";
import { clamp, mean } from "./math";
import { detectPattern } from "./patterns";
import {
  adx,
  atr,
  bollinger,
  ema,
  last,
  macd,
  rsiWilder,
  rvol,
  sessionVolumeVsPrior,
  sma,
  vwapSession,
} from "./indicators";
import { dowStructure, elliottCandidate, fibonacci, nearestLevels, sessionStats, zigzag } from "./structure";
import {
  bayesianSetup,
  hmmRegime,
  markovModel,
  mlTargetVsSl,
  regressionModel,
  timeseriesRange,
  verdict,
} from "./models";
import { buildPlan } from "./engines";
import { istDateKey, sessionBarsLeft, timeframeSeconds, todayKey, sanitizeCandles } from "./market-hours";
import { findStock, unknownStock } from "./universe";

function techBiasFrom(price: number, v: number | null, mode: "above" | "osc" | "macd" | "adx"): Bias {
  if (v == null) return "uncertain";
  if (mode === "above") {
    if (price > v * 1.001) return "bullish";
    if (price < v * 0.999) return "bearish";
    return "neutral";
  }
  if (mode === "osc") {
    if (v >= 58) return "bullish";
    if (v <= 42) return "bearish";
    return "neutral";
  }
  if (mode === "macd") return v > 0 ? "bullish" : v < 0 ? "bearish" : "neutral";
  if (v >= 25) return "bullish";
  return "neutral";
}

function majority(biases: Bias[]): Bias {
  const c = { bullish: 0, bearish: 0, neutral: 0, uncertain: 0 };
  for (const b of biases) c[b] += 1;
  if (c.bullish > c.bearish && c.bullish >= c.neutral) return "bullish";
  if (c.bearish > c.bullish && c.bearish >= c.neutral) return "bearish";
  if (c.neutral >= c.bullish && c.neutral >= c.bearish) return "neutral";
  return "uncertain";
}

export function analyseStock(input: {
  symbol: string;
  name: string;
  sector: string;
  timeframe: Analysis["timeframe"];
  dataMode: Analysis["dataMode"];
  candles: Candle[];
  quote: Quote;
  peers: Quote[];
  market: MarketOverview;
  settings?: UserSettings;
}): Analysis {
  const settings = input.settings ?? DEFAULT_SETTINGS;
  const candles = sanitizeCandles(input.candles).slice(-220);
  const q = input.quote;
  const price = q.price || candles.at(-1)?.close || 0;
  const sampleSize = candles.length;

  const emptyFlags = (): RiskFlags => ({
    lowLiquidity: false,
    highVolatility: false,
    wideSpread: false,
    unusualVolume: false,
    manipulationRisk: false,
    notes: [],
  });

  if (sampleSize < 25 || input.dataMode === "lost") {
    const status: TradeStatus = input.dataMode === "lost" ? "paused" : "insufficient-data";
    return {
      symbol: input.symbol,
      name: input.name,
      sector: input.sector,
      timeframe: input.timeframe,
      dataMode: input.dataMode,
      updatedAt: q.updatedAt,
      lastPrice: price,
      change: q.change,
      changePct: q.changePct,
      volume: q.volume,
      relativeVolume: null,
      trend: "uncertain",
      volatility: "normal",
      marketRegime: input.market.regime,
      marketRegimeConfidence: 0,
      sectorTrend: "uncertain",
      sectorConfirmation: "Neutral",
      technicalScore: 0,
      technical: [],
      pattern: null,
      dow: { structure: "Sideways", last: "Insufficient swings", reversal: false, swings: [] },
      elliott: {
        label: "Elliott Wave count uncertain.",
        confidence: 0,
        points: [],
        invalidation: null,
        uncertain: true,
      },
      fib: null,
      models: [],
      masterScore: 0,
      agreement: 0,
      agreementTotal: 11,
      conflict: false,
      conflictReason: null,
      status,
      statusNote:
        input.dataMode === "lost"
          ? "Live data unavailable — analysis paused."
          : "Insufficient data.",
      plan: buildPlan({
        price,
        atr: null,
        support: null,
        resistance: null,
        vwap: null,
        fib: null,
        swingLow: null,
        swingHigh: null,
        direction: "none",
        conflict: false,
        masterScore: 0,
        settings,
        expectedMoveHint: null,
      }),
      why: "Not enough bars to compute a data-backed setup.",
      invalidationWhy: "Wait for additional candles.",
      timeline: [],
      levels: {
        vwap: null,
        pdh: null,
        pdl: null,
        orh: null,
        orl: null,
        dayHigh: q.dayHigh,
        dayLow: q.dayLow,
        support: null,
        resistance: null,
        ema9: null,
        ema20: null,
        ema50: null,
        sma20: null,
        sma50: null,
        rsi: null,
        macd: null,
        macdSignal: null,
        atr: null,
        adx: null,
        bbUpper: null,
        bbLower: null,
        bbMid: null,
      },
      expectedRange: null,
      ml: { available: false, t1BeforeSl: null, slBeforeT1: null, note: "Insufficient data." },
      bayesian: {
        available: false,
        probability: null,
        note: "Insufficient historical data for reliable Bayesian probability.",
      },
      markov: {
        state: "Neutral",
        next: [],
        available: false,
        note: "Insufficient historical data for Markov transitions.",
      },
      hmm: {
        regime: input.market.regime,
        confidence: 0,
        available: false,
        note: "Insufficient data for HMM regime detection.",
      },
      riskFlags: emptyFlags(),
      sampleSize,
    };
  }

  const c = candles.map((x) => x.close);
  const e9 = ema(c, 9);
  const e20 = ema(c, 20);
  const e50 = ema(c, 50);
  const s20 = sma(c, 20);
  const s50 = sma(c, 50);
  const vw = vwapSession(candles);
  const rsi = rsiWilder(c, 14);
  const mac = macd(c);
  const a = atr(candles, 14);
  const ad = adx(candles, 14);
  const bb = bollinger(c, 20, 2);
  const rv = rvol(candles, 20);
  const sessRvol = sessionVolumeVsPrior(candles);
  const rvolLast = (() => {
    for (let i = rv.length - 2; i >= 0; i--) {
      if (rv[i] != null && (rv[i] as number) > 0) return rv[i] as number;
    }
    return last(rv) ?? sessRvol;
  })();
  const atrLast = last(a);
  const ema20 = last(e20);
  const ema50 = last(e50);
  const vwap = last(vw);
  const rsiLast = last(rsi);
  const macdLast = last(mac.macd);
  const macdSig = last(mac.signal);
  const adxLast = last(ad);

  const readings: TechnicalReading[] = [
    { name: "EMA 9", value: last(e9)?.toFixed(2) ?? "—", bias: techBiasFrom(price, last(e9), "above") },
    { name: "EMA 20", value: ema20?.toFixed(2) ?? "—", bias: techBiasFrom(price, ema20, "above") },
    { name: "EMA 50", value: ema50?.toFixed(2) ?? "—", bias: techBiasFrom(price, ema50, "above") },
    { name: "SMA 20", value: last(s20)?.toFixed(2) ?? "—", bias: techBiasFrom(price, last(s20), "above") },
    { name: "SMA 50", value: last(s50)?.toFixed(2) ?? "—", bias: techBiasFrom(price, last(s50), "above") },
    { name: "VWAP", value: vwap?.toFixed(2) ?? "—", bias: techBiasFrom(price, vwap, "above") },
    { name: "RSI 14", value: rsiLast?.toFixed(1) ?? "—", bias: techBiasFrom(price, rsiLast, "osc") },
    { name: "MACD", value: macdLast?.toFixed(3) ?? "—", bias: techBiasFrom(price, macdLast, "macd") },
    {
      name: "ADX 14",
      value: adxLast?.toFixed(1) ?? "—",
      bias: adxLast == null ? "uncertain" : adxLast >= 20 ? (price > (ema20 ?? price) ? "bullish" : "bearish") : "neutral",
    },
    {
      name: "ATR 14",
      value: atrLast?.toFixed(2) ?? "—",
      bias: "neutral",
    },
    {
      name: "Rel volume",
      value: rvolLast?.toFixed(2) ?? "—",
      bias: rvolLast == null ? "uncertain" : rvolLast > 1.2 ? "bullish" : rvolLast < 0.7 ? "bearish" : "neutral",
    },
  ];

  const techScoreInner =
    readings.filter((r) => r.bias === "bullish").length - readings.filter((r) => r.bias === "bearish").length;
  const technicalScore = clamp(50 + techScoreInner * 6, 5, 95);
  const techBias: Bias = technicalScore >= 58 ? "bullish" : technicalScore <= 42 ? "bearish" : "neutral";
  const trend: Bias =
    ema20 != null && ema50 != null
      ? price > ema20 && ema20 > ema50
        ? "bullish"
        : price < ema20 && ema20 < ema50
          ? "bearish"
          : "neutral"
      : techBias;

  const atrp = atrLast && price ? (atrLast / price) * 100 : 1;
  const volatility: Analysis["volatility"] = atrp > 2.2 ? "high" : atrp < 0.7 ? "low" : "normal";

  const minPct = Math.max(0.003, (atrLast ?? price * 0.01) / price * 0.8);
  const swings = zigzag(candles, minPct);
  const dow = dowStructure(swings);
  const elli = elliottCandidate(swings);
  const fib = fibonacci(swings);
  const { support, resistance } = nearestLevels(candles, swings, price);
  const sess = sessionStats(candles, todayKey());
  const pattern = detectPattern(candles, trend, rvolLast);

  const ts = timeseriesRange(candles, sessionBarsLeft(timeframeSeconds(input.timeframe)));
  const mk = markovModel(candles);
  const hmm = hmmRegime(candles);
  const bayes = bayesianSetup(
    candles,
    pattern?.bias ?? "neutral",
    techBias,
    rvolLast,
    vwap != null ? price > vwap : false,
  );
  const reg = regressionModel(candles);

  const atrForPlan = atrLast ?? price * 0.01;
  const t1Dist = atrForPlan;
  const slDist = atrForPlan * 1.15;
  const ml = mlTargetVsSl(candles, t1Dist, slDist);

  const fibBias: Bias = !fib
    ? "uncertain"
    : fib.direction === "up" && price >= fib.swingLow
      ? "bullish"
      : fib.direction === "down"
        ? "bearish"
        : "neutral";

  const models = [
    verdict(
      "candlestick",
      "Candlestick",
      pattern?.bias ?? "uncertain",
      Boolean(pattern),
      pattern ? `${pattern.name} · ${pattern.context}` : "No dominant pattern",
      undefined,
      pattern ? (pattern.context === "Strong" ? 0.7 : 0.4) : 0,
      pattern ? undefined : "No pattern with sufficient context.",
    ),
    verdict("technical", "Technical", techBias, true, `Score ${technicalScore}/100`),
    verdict(
      "dow",
      "Dow Theory",
      dow.structure === "Bullish" ? "bullish" : dow.structure === "Bearish" ? "bearish" : "neutral",
      true,
      dow.last,
    ),
    verdict(
      "elliott",
      "Elliott Wave",
      elli.uncertain ? "uncertain" : elli.label.includes("bullish") ? "bullish" : elli.label.includes("bearish") ? "bearish" : "neutral",
      !elli.uncertain,
      elli.label,
      undefined,
      elli.confidence,
      elli.uncertain ? "Elliott Wave count uncertain." : undefined,
    ),
    verdict("fibonacci", "Fibonacci", fibBias, Boolean(fib), fib ? `${fib.direction} swing` : "No swing"),
    verdict(
      "bayesian",
      "Bayesian",
      bayes.bias,
      bayes.available,
      bayes.available && bayes.probability != null
        ? `${Math.round(bayes.probability * 100)}%`
        : bayes.note,
      undefined,
      bayes.probability ?? undefined,
      bayes.available ? undefined : bayes.note,
    ),
    verdict(
      "timeseries",
      "Time series",
      ts?.bias ?? "uncertain",
      Boolean(ts),
      ts ? `Range ${ts.low.toFixed(2)} – ${ts.high.toFixed(2)}` : "Insufficient data",
      undefined,
      ts?.confidence,
    ),
    verdict("markov", "Markov", mk.bias, mk.available, mk.available ? mk.state : mk.note),
    verdict("hmm", "HMM regime", hmm.bias, hmm.available, hmm.available ? hmm.regime : hmm.note, undefined, hmm.confidence),
    verdict(
      "regression",
      "Regression",
      reg.bias,
      reg.available,
      reg.available ? `Bias ${reg.bias}. ${reg.features}` : reg.note,
      undefined,
      reg.confidence,
    ),
    verdict(
      "ml",
      "Machine learning",
      ml.bias,
      ml.available,
      ml.available && ml.t1 != null ? `T1 before SL ${Math.round(ml.t1 * 100)}%` : ml.note,
      undefined,
      ml.t1 ?? undefined,
      ml.available ? undefined : ml.note,
    ),
  ];

  const bullN = models.filter((m) => m.bias === "bullish").length;
  const bearN = models.filter((m) => m.bias === "bearish").length;
  const agreeDir: Bias = bullN > bearN ? "bullish" : bearN > bullN ? "bearish" : "neutral";
  const agreement = models.filter((m) => m.bias === agreeDir && agreeDir !== "neutral").length;
  const conflict = bullN >= 2 && bearN >= 2 && Math.abs(bullN - bearN) < 3;
  const conflictReason = conflict
    ? "Models do not currently agree sufficiently for a high-confidence setup."
    : null;

  let master = 50 + (bullN - bearN) * 6;
  master += Math.round((technicalScore - 50) * 0.25);
  if (pattern?.context === "Strong") master += 4;
  if (rvolLast && rvolLast > 1.3) master += 3;
  if (conflict) master -= 18;
  if (input.market.regime === "High Volatility") master -= 4;
  if (
    (agreeDir === "bullish" && input.market.regime === "Bearish Trend") ||
    (agreeDir === "bearish" && input.market.regime === "Bullish Trend")
  )
    master -= 8;
  master = Math.round(clamp(master, 4, 96));

  const sectorMoves = input.peers.map((p) => p.changePct);
  const sectorAvg = sectorMoves.length ? mean(sectorMoves) : 0;
  const sectorTrend: Bias = sectorAvg > 0.25 ? "bullish" : sectorAvg < -0.25 ? "bearish" : "neutral";
  const sectorConfirmation =
    sectorTrend === "neutral" || trend === "neutral"
      ? "Neutral"
      : sectorTrend === trend
        ? "Supportive"
        : "Divergent";

  const direction: "long" | "short" | "none" =
    conflict || master < 52 || agreeDir === "neutral" ? "none" : agreeDir === "bullish" ? "long" : "short";

  const fibEntry =
    fib?.levels.find((l) => l.label.startsWith("61.8") || l.label.startsWith("50.0"))?.price ?? null;

  const plan = buildPlan({
    price,
    atr: atrLast,
    support,
    resistance,
    vwap,
    fib: fibEntry,
    swingLow: swings.filter((s) => s.kind === "low").at(-1)?.price ?? null,
    swingHigh: swings.filter((s) => s.kind === "high").at(-1)?.price ?? null,
    direction,
    conflict,
    masterScore: master,
    settings,
    expectedMoveHint: ts ? ts.high - ts.low : atrLast,
  });

  let status: TradeStatus = "no-setup";
  let statusNote = plan.confirmation;
  if (conflict) {
    status = "model-conflict";
    statusNote = conflictReason ?? statusNote;
  } else if (sampleSize < 40) {
    status = "insufficient-data";
    statusNote = "Insufficient data.";
  } else if (!plan.movementOk && plan.side !== "none") {
    status = "insufficient-movement";
    statusNote = plan.movementNote;
  } else if (volatility === "high" && master < settings.minAiScore) {
    status = "high-volatility";
    statusNote = "Range is expanded. Waiting for structure to settle before sizing a trade.";
  } else if (plan.side === "none") {
    status = "no-setup";
    statusNote =
      resistance != null
        ? `Waiting for breakout above ₹${resistance.toFixed(2)} with volume confirmation.`
        : "No high-quality setup. Waiting for structure, volume and model agreement.";
  } else if (plan.entryLow != null && price >= plan.entryLow && plan.entryHigh != null && price <= plan.entryHigh) {
    status = "waiting-for-entry";
    statusNote = "Price is inside the entry zone. Waiting for confirmation.";
  } else if (plan.side === "long" && plan.entryHigh != null && price > plan.entryHigh) {
    status = "entry-triggered";
  } else if (plan.side === "short" && plan.entryLow != null && price < plan.entryLow) {
    status = "entry-triggered";
  } else if (plan.setup === "breakout") {
    status = "breakout-watch";
  } else if (plan.setup === "pullback") {
    status = "retest";
  } else if (plan.side === "short") {
    status = "bearish";
  } else if (master < settings.minAiScore) {
    status = "waiting-for-entry";
    statusNote = `Score ${master}/100 is below your minimum ${settings.minAiScore}. ${plan.confirmation}`;
  }

  const whyParts: string[] = [];
  if (vwap) whyParts.push(`Price is ${price >= vwap ? "above" : "below"} VWAP.`);
  if (ema20) whyParts.push(`EMA 20 is ${price >= ema20 ? "supportive" : "overhead"}.`);
  whyParts.push(`Dow structure is ${dow.structure.toLowerCase()}.`);
  if (rvolLast) whyParts.push(`Relative volume is ${rvolLast.toFixed(2)}×.`);
  if (pattern) whyParts.push(`Latest candle: ${pattern.name} (${pattern.context.toLowerCase()} context).`);
  whyParts.push(`HMM: ${hmm.available ? hmm.regime : "not available"}.`);
  if (ml.available && ml.t1 != null)
    whyParts.push(`Classification model estimates ${Math.round(ml.t1 * 100)}% chance Target 1 prints before the stop.`);
  if (elli.uncertain) whyParts.push("Elliott Wave confidence is low.");
  if (conflict) whyParts.push("Several models disagree, so this is not a high-confidence setup.");
  if (sectorConfirmation === "Divergent") whyParts.push("Sector trend does not confirm the stock.");

  const timeline: TimelineEvent[] = [];
  const today = candles.filter((x) => istDateKey(x.time) === todayKey());
  if (today[0]) timeline.push({ time: today[0].time, label: "Session open" });
  for (let i = 1; i < today.length; i++) {
    const r = rv[candles.indexOf(today[i])];
    if (r && r > 1.8) {
      timeline.push({ time: today[i].time, label: "Relative volume increased" });
      break;
    }
  }
  const orh = sess.orh;
  const pdh = sess.pdh;
  if (orh != null && today.some((x) => x.high >= orh)) {
    const bar = today.find((x) => x.high >= orh);
    if (bar) timeline.push({ time: bar.time, label: `Opening-range high tested ₹${orh.toFixed(2)}` });
  }
  if (pdh != null && today.some((x) => x.close > pdh)) {
    const bar = today.find((x) => x.close > pdh);
    if (bar) timeline.push({ time: bar.time, label: "Previous-day high broken" });
  }
  if (pattern) timeline.push({ time: pattern.at, label: `${pattern.name} printed` });
  if (plan.entryHigh && today.some((x) => x.close > plan.entryHigh! && plan.side === "long")) {
    const bar = today.find((x) => x.close > plan.entryHigh!);
    if (bar) timeline.push({ time: bar.time, label: "Entry confirmation" });
  }

  const notional = price * 5000;
  const flags = emptyFlags();
  if (q.volume * price < 2e7) {
    flags.lowLiquidity = true;
    flags.notes.push("Low liquidity — fills may slip.");
  }
  if (volatility === "high") {
    flags.highVolatility = true;
    flags.notes.push("High volatility versus recent ATR.");
  }
  const lastBar = candles[candles.length - 1];
  const spreadProxy = lastBar ? (lastBar.high - lastBar.low) / lastBar.close : 0;
  if (spreadProxy > 0.012) {
    flags.wideSpread = true;
    flags.notes.push("Wide bar range — treat as a spread/slippage warning.");
  }
  if (rvolLast != null && rvolLast > 3) {
    flags.unusualVolume = true;
    flags.notes.push("Unusual volume spike.");
  }
  if (flags.lowLiquidity && rvolLast != null && rvolLast > 4) {
    flags.manipulationRisk = true;
    flags.notes.push("High-risk tape: thin book plus unusual volume.");
  }
  if (notional && price < 20) flags.notes.push("Low listed price — not automatically a penny stock.");

  return {
    symbol: input.symbol,
    name: input.name,
    sector: input.sector,
    timeframe: input.timeframe,
    dataMode: input.dataMode,
    updatedAt: q.updatedAt,
    lastPrice: price,
    change: q.change,
    changePct: q.changePct,
    volume: q.volume,
    relativeVolume: rvolLast,
    trend,
    volatility,
    marketRegime: hmm.available ? hmm.regime : input.market.regime,
    marketRegimeConfidence: hmm.confidence,
    sectorTrend,
    sectorConfirmation,
    technicalScore,
    technical: readings,
    pattern,
    dow: { ...dow, swings },
    elliott: elli,
    fib,
    models,
    masterScore: master,
    agreement,
    agreementTotal: 11,
    conflict,
    conflictReason,
    status,
    statusNote,
    plan,
    why: whyParts.join(" "),
    invalidationWhy: plan.invalidationText,
    timeline,
    levels: {
      vwap,
      pdh: sess.pdh,
      pdl: sess.pdl,
      orh: sess.orh,
      orl: sess.orl,
      dayHigh: sess.dayHigh ?? q.dayHigh,
      dayLow: sess.dayLow ?? q.dayLow,
      support,
      resistance,
      ema9: last(e9),
      ema20,
      ema50,
      sma20: last(s20),
      sma50: last(s50),
      rsi: rsiLast,
      macd: macdLast,
      macdSignal: macdSig,
      atr: atrLast,
      adx: adxLast,
      bbUpper: last(bb.upper),
      bbLower: last(bb.lower),
      bbMid: last(bb.mid),
    },
    expectedRange: ts ? { low: ts.low, high: ts.high, confidence: ts.confidence } : null,
    ml: { available: ml.available, t1BeforeSl: ml.t1, slBeforeT1: ml.sl, note: ml.note },
    bayesian: { available: bayes.available, probability: bayes.probability, note: bayes.note },
    markov: { state: mk.state, next: mk.next, available: mk.available, note: mk.note },
    hmm: { regime: hmm.regime, confidence: hmm.confidence, available: hmm.available, note: hmm.note },
    riskFlags: flags,
    sampleSize,
  };
}

export function analyseFromChart(payload: ChartPayload, settings: UserSettings): Analysis {
  const info = findStock(payload.symbol) ?? unknownStock(payload.symbol);
  return analyseStock({
    symbol: payload.symbol,
    name: payload.name || info.name,
    sector: payload.sector || info.sector,
    timeframe: payload.timeframe,
    dataMode: payload.dataMode,
    candles: payload.candles,
    quote: payload.quote,
    peers: payload.peers,
    market: payload.market,
    settings,
  });
}

export { majority };
