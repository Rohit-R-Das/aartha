export const TIMEFRAMES = [
  "1m",
  "3m",
  "5m",
  "10m",
  "15m",
  "30m",
  "1H",
  "4H",
  "D",
] as const;

export type Timeframe = (typeof TIMEFRAMES)[number];

export type DataMode = "delayed" | "demo" | "lost";

export type Bias = "bullish" | "bearish" | "neutral" | "uncertain";

export type SetupKind =
  | "breakout"
  | "pullback"
  | "reversal"
  | "momentum"
  | "range"
  | "none";

export type TradeStatus =
  | "entry-triggered"
  | "waiting-for-entry"
  | "breakout-watch"
  | "retest"
  | "high-volatility"
  | "no-setup"
  | "bearish"
  | "model-conflict"
  | "insufficient-movement"
  | "insufficient-data"
  | "paused";

export type MarketSession = "preopen" | "open" | "closed" | "weekend";

export type RegimeLabel =
  | "Bullish Trend"
  | "Bearish Trend"
  | "Sideways"
  | "High Volatility"
  | "Low Volatility"
  | "Momentum Expansion"
  | "Momentum Weakening";

export type MarkovState =
  | "Strong Bull"
  | "Bull"
  | "Neutral"
  | "Bear"
  | "Strong Bear";

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Quote {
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
}

export interface StockInfo {
  symbol: string;
  name: string;
  yahoo: string;
  bse?: string;
  sector: string;
  nifty: boolean;
  scan: boolean;
  lowPrice: boolean;
  aliases: string[];
}

export interface UserSettings {
  timeframe: Timeframe;
  minAiScore: number;
  minAgreement: number;
  preferredMoveMin: number;
  preferredMoveMax: number;
  maxRiskPct: number;
  preferredLeverage: number;
  lowPriceThreshold: number;
  capital: number;
  broker: "zerodha" | "upstox" | "angel" | "dhan" | "fyers" | "other";
  overlays: {
    vwap: boolean;
    ema9: boolean;
    ema20: boolean;
    ema50: boolean;
    bb: boolean;
    fib: boolean;
    dow: boolean;
    elliott: boolean;
    levels: boolean;
    volume: boolean;
  };
}

export const DEFAULT_SETTINGS: UserSettings = {
  timeframe: "5m",
  minAiScore: 70,
  minAgreement: 7,
  preferredMoveMin: 4,
  preferredMoveMax: 5,
  maxRiskPct: 1,
  preferredLeverage: 5,
  lowPriceThreshold: 50,
  capital: 10000,
  broker: "other",
  overlays: {
    vwap: true,
    ema9: false,
    ema20: true,
    ema50: true,
    bb: false,
    fib: true,
    dow: true,
    elliott: false,
    levels: true,
    volume: true,
  },
};

export interface TechnicalReading {
  name: string;
  value: string;
  bias: Bias;
}

export interface CandlePatternHit {
  name: string;
  bias: Bias;
  context: "Strong" | "Moderate" | "Weak";
  at: number;
  interpretation: string;
}

export interface SwingPoint {
  index: number;
  time: number;
  price: number;
  kind: "high" | "low";
}

export interface ModelVerdict {
  id: string;
  name: string;
  bias: Bias;
  available: boolean;
  summary: string;
  detail?: string;
  confidence?: number;
  extra?: Record<string, string | number>;
  unavailableReason?: string;
}

export interface FibSet {
  swingHigh: number;
  swingLow: number;
  direction: "up" | "down";
  levels: { label: string; price: number }[];
}

export interface WaveCount {
  label: string;
  confidence: number;
  points: { label: string; time: number; price: number }[];
  invalidation: number | null;
  alternative?: string;
  uncertain: boolean;
}

export interface EntryPlan {
  side: "long" | "short" | "none";
  setup: SetupKind;
  entryLow: number | null;
  entryHigh: number | null;
  preferred: number | null;
  confirmation: string;
  invalidation: number | null;
  invalidationText: string;
  t1: number | null;
  t2: number | null;
  t3: number | null;
  stop: number | null;
  expectedMove: number | null;
  riskPerShare: number | null;
  rewardPerShare: number | null;
  rr: number | null;
  movementOk: boolean;
  movementNote: string;
}

export interface TimelineEvent {
  time: number;
  label: string;
}

export interface RiskFlags {
  lowLiquidity: boolean;
  highVolatility: boolean;
  wideSpread: boolean;
  unusualVolume: boolean;
  manipulationRisk: boolean;
  notes: string[];
}

export interface Analysis {
  symbol: string;
  name: string;
  sector: string;
  timeframe: Timeframe;
  dataMode: DataMode;
  updatedAt: number;
  lastPrice: number;
  change: number;
  changePct: number;
  volume: number;
  relativeVolume: number | null;
  trend: Bias;
  volatility: "low" | "normal" | "high";
  marketRegime: RegimeLabel;
  marketRegimeConfidence: number;
  sectorTrend: Bias;
  sectorConfirmation: "Supportive" | "Divergent" | "Neutral";
  technicalScore: number;
  technical: TechnicalReading[];
  pattern: CandlePatternHit | null;
  dow: {
    structure: "Bullish" | "Bearish" | "Sideways";
    last: string;
    reversal: boolean;
    swings: SwingPoint[];
  };
  elliott: WaveCount;
  fib: FibSet | null;
  models: ModelVerdict[];
  masterScore: number;
  agreement: number;
  agreementTotal: number;
  conflict: boolean;
  conflictReason: string | null;
  status: TradeStatus;
  statusNote: string;
  plan: EntryPlan;
  why: string;
  invalidationWhy: string;
  timeline: TimelineEvent[];
  levels: {
    vwap: number | null;
    pdh: number | null;
    pdl: number | null;
    orh: number | null;
    orl: number | null;
    dayHigh: number | null;
    dayLow: number | null;
    support: number | null;
    resistance: number | null;
    ema9: number | null;
    ema20: number | null;
    ema50: number | null;
    sma20: number | null;
    sma50: number | null;
    rsi: number | null;
    macd: number | null;
    macdSignal: number | null;
    atr: number | null;
    adx: number | null;
    bbUpper: number | null;
    bbLower: number | null;
    bbMid: number | null;
  };
  expectedRange: { low: number; high: number; confidence: number } | null;
  ml: {
    available: boolean;
    t1BeforeSl: number | null;
    slBeforeT1: number | null;
    note: string;
  };
  bayesian: {
    available: boolean;
    probability: number | null;
    note: string;
  };
  markov: {
    state: MarkovState;
    next: { state: MarkovState; p: number }[];
    available: boolean;
    note: string;
  };
  hmm: {
    regime: RegimeLabel;
    confidence: number;
    available: boolean;
    note: string;
  };
  riskFlags: RiskFlags;
  sampleSize: number;
}

export interface OpportunityRow {
  symbol: string;
  name: string;
  sector: string;
  price: number;
  changePct: number;
  volume: number;
  rvol: number | null;
  trend: Bias;
  setup: SetupKind;
  status: TradeStatus;
  statusNote: string;
  entry: number | null;
  t1: number | null;
  sl: number | null;
  rr: number | null;
  expectedMove: number | null;
  masterScore: number;
  agreement: number;
  agreementTotal: number;
  conflict: boolean;
  dataMode: DataMode;
}

export interface IndexTick {
  key: "nifty" | "banknifty" | "finnifty" | "vix";
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePct: number;
}

export interface MarketOverview {
  dataMode: DataMode;
  session: MarketSession;
  updatedAt: number;
  indices: IndexTick[];
  advances: number;
  declines: number;
  unchanged: number;
  breadthSample: number;
  regime: RegimeLabel;
  regimeNote: string;
  quotes: Quote[];
}

export interface ChartPayload {
  symbol: string;
  yahoo: string;
  name: string;
  sector: string;
  timeframe: Timeframe;
  dataMode: DataMode;
  updatedAt: number;
  quote: Quote;
  candles: Candle[];
  daily: Candle[];
  peers: Quote[];
  market: MarketOverview;
  analysis: Analysis;
}

export interface JournalEntry {
  id: string;
  symbol: string;
  name: string;
  side: "long" | "short";
  entry: number;
  stop: number;
  t1: number;
  t2?: number;
  qty: number;
  notes: string;
  openedAt: number;
  closedAt?: number;
  exit?: number;
  result?: "open" | "t1" | "t2" | "sl" | "manual";
}

export interface WatchItem {
  symbol: string;
  category: WatchCategory;
  alert?: number;
  addedAt: number;
}

export type WatchCategory =
  | "my"
  | "breakouts"
  | "momentum"
  | "low"
  | "reversal"
  | "longterm";

export const WATCH_LABEL: Record<WatchCategory, string> = {
  my: "My Stocks",
  breakouts: "Breakouts",
  momentum: "Momentum",
  low: "Low Price",
  reversal: "Reversal",
  longterm: "Long Term",
};

export const MODEL_IDS = [
  "candlestick",
  "technical",
  "dow",
  "elliott",
  "fibonacci",
  "bayesian",
  "timeseries",
  "markov",
  "hmm",
  "regression",
  "ml",
] as const;

export type ModelId = (typeof MODEL_IDS)[number];
