import type { Analysis, EntryPlan, SetupKind, UserSettings } from "./types";
import { px } from "./math";

export function buildPlan(args: {
  price: number;
  atr: number | null;
  support: number | null;
  resistance: number | null;
  vwap: number | null;
  fib: number | null;
  swingLow: number | null;
  swingHigh: number | null;
  direction: "long" | "short" | "none";
  conflict: boolean;
  masterScore: number;
  settings: UserSettings;
  expectedMoveHint: number | null;
}): EntryPlan {
  const empty = (setup: SetupKind, note: string, movementOk = true): EntryPlan => ({
    side: "none",
    setup,
    entryLow: null,
    entryHigh: null,
    preferred: null,
    confirmation: note,
    invalidation: null,
    invalidationText: note,
    t1: null,
    t2: null,
    t3: null,
    stop: null,
    expectedMove: args.expectedMoveHint,
    riskPerShare: null,
    rewardPerShare: null,
    rr: null,
    movementOk,
    movementNote: note,
  });

  if (args.conflict) {
    return empty(
      "none",
      "Models do not currently agree sufficiently for a high-confidence setup.",
    );
  }
  if (args.direction === "none") {
    return empty("none", "No directional edge after combining structure, volume and model outputs.");
  }
  const atr = args.atr ?? args.price * 0.008;
  const long = args.direction === "long";
  const support = args.support ?? args.vwap ?? args.swingLow ?? args.price - atr;
  const resistance = args.resistance ?? args.swingHigh ?? args.price + atr;
  let setup: SetupKind = "momentum";
  if (long && args.price < (args.vwap ?? args.price) * 1.002) setup = "pullback";
  if (long && args.resistance && args.price > args.resistance * 0.998) setup = "breakout";
  if (!long && args.support && args.price < args.support * 1.002) setup = "breakout";
  if (args.masterScore < 55) setup = "range";

  const preferred = long
    ? px(Math.max(support, args.vwap ?? support, args.fib ?? support))
    : px(Math.min(resistance, args.vwap ?? resistance, args.fib ?? resistance));
  const entryLow = px(long ? preferred - 0.25 * atr : preferred);
  const entryHigh = px(long ? preferred + 0.15 * atr : preferred + 0.25 * atr);
  const stopRaw = long
    ? Math.min(args.swingLow ?? preferred - 1.2 * atr, preferred - 1.1 * atr)
    : Math.max(args.swingHigh ?? preferred + 1.2 * atr, preferred + 1.1 * atr);
  const stop = px(stopRaw);
  const t1 = px(long ? Math.min(resistance, preferred + 1.0 * atr) : Math.max(support, preferred - 1.0 * atr));
  const t2 = px(long ? preferred + 1.618 * atr : preferred - 1.618 * atr);
  const t3 = px(long ? preferred + 2.4 * atr : preferred - 2.4 * atr);
  const expectedMove = Math.abs(t1 - preferred);
  const risk = Math.abs(preferred - stop);
  const reward = Math.abs(t1 - preferred);
  const movementOk = expectedMove + 1e-9 >= args.settings.preferredMoveMin * 0.55;
  const movementNote = movementOk
    ? `Expected move to T1 is ₹${expectedMove.toFixed(2)}.`
    : "Insufficient expected movement for selected preference.";

  if (args.masterScore < args.settings.minAiScore) {
    return {
      side: args.direction,
      setup,
      entryLow,
      entryHigh,
      preferred,
      confirmation: long
        ? `Waiting for confirmation: hold above ₹${preferred.toFixed(2)} with volume.`
        : `Waiting for confirmation: rejection below ₹${preferred.toFixed(2)} with volume.`,
      invalidation: stop,
      invalidationText: long
        ? `Break below ₹${stop.toFixed(2)} with strong volume invalidates the bullish setup.`
        : `Break above ₹${stop.toFixed(2)} with strong volume invalidates the bearish setup.`,
      t1,
      t2,
      t3,
      stop,
      expectedMove,
      riskPerShare: risk,
      rewardPerShare: reward,
      rr: risk > 0 ? reward / risk : null,
      movementOk,
      movementNote:
        `Master score ${args.masterScore}/100 is below your minimum ${args.settings.minAiScore}. ` +
        movementNote,
    };
  }

  return {
    side: args.direction,
    setup,
    entryLow: Math.min(entryLow, entryHigh),
    entryHigh: Math.max(entryLow, entryHigh),
    preferred,
    confirmation: long
      ? `Confirmation:  close above ₹${(args.resistance ?? entryHigh).toFixed(2)} with relative volume > 1.2.`
      : `Confirmation: close below ₹${(args.support ?? entryLow).toFixed(2)} with relative volume > 1.2.`,
    invalidation: stop,
    invalidationText: long
      ? `Break below ₹${stop.toFixed(2)} with strong volume invalidates the bullish setup.`
      : `Break above ₹${stop.toFixed(2)} with strong volume invalidates the bearish setup.`,
    t1,
    t2,
    t3,
    stop,
    expectedMove,
    riskPerShare: risk,
    rewardPerShare: reward,
    rr: risk > 0 ? reward / risk : null,
    movementOk,
    movementNote,
  };
}

export function toOpportunity(a: Analysis) {
  return {
    symbol: a.symbol,
    name: a.name,
    sector: a.sector,
    price: a.lastPrice,
    changePct: a.changePct,
    volume: a.volume,
    rvol: a.relativeVolume,
    trend: a.trend,
    setup: a.plan.setup,
    status: a.status,
    statusNote: a.statusNote,
    entry: a.plan.preferred,
    t1: a.plan.t1,
    sl: a.plan.stop,
    rr: a.plan.rr,
    expectedMove: a.plan.expectedMove,
    masterScore: a.masterScore,
    agreement: a.agreement,
    agreementTotal: a.agreementTotal,
    conflict: a.conflict,
    dataMode: a.dataMode,
  };
}
