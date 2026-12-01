import type { Candle, MarketSession } from "./types";

const IST = "Asia/Kolkata";

/** Unix seconds between 2000 and 2100. Accepts ms timestamps from some Yahoo payloads. */
export function sanitizeUnix(t: number): number | null {
  if (!Number.isFinite(t)) return null;
  let x = t;
  if (x > 1e12) x = Math.floor(x / 1000);
  if (x > 1e11) x = Math.floor(x / 1000);
  if (x < 946_684_800 || x > 4_102_444_800) return null;
  return Math.floor(x);
}

export function sanitizeCandles(candles: Candle[]): Candle[] {
  const map = new Map<number, Candle>();
  for (const c of candles) {
    const time = sanitizeUnix(c.time);
    if (time == null) continue;
    if (![c.open, c.high, c.low, c.close].every((v) => Number.isFinite(v))) continue;
    if (c.high < c.low || c.close <= 0) continue;
    map.set(time, {
      time,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: Number.isFinite(c.volume) ? Math.max(0, c.volume) : 0,
    });
  }
  return [...map.values()].sort((a, b) => a.time - b.time);
}

export function istNow(date = new Date()): {
  weekday: number;
  hour: number;
  minute: number;
  y: number;
  m: number;
  d: number;
  minutes: number;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const wd = get("weekday");
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  return {
    weekday: map[wd] ?? 0,
    hour,
    minute,
    y: Number(get("year")),
    m: Number(get("month")),
    d: Number(get("day")),
    minutes: hour * 60 + minute,
  };
}

export function marketSession(date = new Date()): MarketSession {
  const t = istNow(date);
  if (t.weekday === 0 || t.weekday === 6) return "weekend";
  if (t.minutes >= 9 * 60 + 15 && t.minutes < 15 * 60 + 30) return "open";
  if (t.minutes >= 9 * 60 && t.minutes < 9 * 60 + 15) return "preopen";
  return "closed";
}

export function istDateKey(unixSec: number): string {
  const t0 = sanitizeUnix(unixSec);
  if (t0 == null) return "invalid";
  const t = istNow(new Date(t0 * 1000));
  return `${t.y}-${String(t.m).padStart(2, "0")}-${String(t.d).padStart(2, "0")}`;
}

export function minutesFromOpen(unixSec: number): number {
  const t0 = sanitizeUnix(unixSec);
  if (t0 == null) return 0;
  const t = istNow(new Date(t0 * 1000));
  return t.minutes - (9 * 60 + 15);
}

export function todayKey(date = new Date()): string {
  const t = istNow(date);
  return `${t.y}-${String(t.m).padStart(2, "0")}-${String(t.d).padStart(2, "0")}`;
}

export function sessionBarsLeft(barSec: number, date = new Date()): number {
  const t = istNow(date);
  const end = 15 * 60 + 30;
  const leftMin = Math.max(0, end - t.minutes);
  return Math.max(1, Math.round((leftMin * 60) / barSec));
}

export function timeframeSeconds(tf: string): number {
  switch (tf) {
    case "1m":
      return 60;
    case "3m":
      return 180;
    case "5m":
      return 300;
    case "10m":
      return 600;
    case "15m":
      return 900;
    case "30m":
      return 1800;
    case "1H":
      return 3600;
    case "4H":
      return 14400;
    default:
      return 86400;
  }
}
