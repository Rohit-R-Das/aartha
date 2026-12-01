import type { Bias, DataMode, MarketSession, TradeStatus } from "./types";

const INR = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const INR0 = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

const PCT = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});

export function inr(n: number | null | undefined, d = 2): string {
  if (n == null || !Number.isFinite(n)) return "—";
  if (d === 0) return `₹${INR0.format(n)}`;
  return `₹${INR.format(n)}`;
}

export function num(n: number | null | undefined, d = 2): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString("en-IN", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

export function pct(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return `${PCT.format(n)}%`;
}

export function signedInr(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  const sign = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${sign}₹${INR.format(Math.abs(n))}`;
}

export function volFmt(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  if (abs >= 1e7) return `${(n / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${(n / 1e5).toFixed(2)} L`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(2)} K`;
  return INR0.format(n);
}

export function rrFmt(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return `1:${n.toFixed(2)}`;
}

export function clock(ts: number | null | undefined): string {
  if (!ts) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(ts * 1000));
}

export function clockHm(ts: number | null | undefined): string {
  if (!ts) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(ts * 1000));
}

export function sessionLabel(s: MarketSession): string {
  if (s === "open") return "OPEN";
  if (s === "preopen") return "PRE-OPEN";
  if (s === "weekend") return "WEEKEND";
  return "CLOSED";
}

export function dataLabel(m: DataMode): string {
  if (m === "delayed") return "DELAYED";
  if (m === "demo") return "DEMO";
  return "CONNECTION LOST";
}

export function biasLabel(b: Bias): string {
  if (b === "bullish") return "Bullish";
  if (b === "bearish") return "Bearish";
  if (b === "neutral") return "Neutral";
  return "Uncertain";
}

export function statusLabel(s: TradeStatus): string {
  switch (s) {
    case "entry-triggered":
      return "Entry triggered";
    case "waiting-for-entry":
      return "Waiting for entry";
    case "breakout-watch":
      return "Breakout watch";
    case "retest":
      return "Retest";
    case "high-volatility":
      return "High volatility";
    case "no-setup":
      return "No setup";
    case "bearish":
      return "Bearish";
    case "model-conflict":
      return "Model conflict";
    case "insufficient-movement":
      return "Insufficient movement";
    case "insufficient-data":
      return "Insufficient data";
    case "paused":
      return "Analysis paused";
  }
}

export function biasClass(b: Bias): string {
  if (b === "bullish") return "text-bull";
  if (b === "bearish") return "text-bear";
  if (b === "uncertain") return "text-warn";
  return "text-muted";
}

export function chgClass(n: number): string {
  if (n > 0) return "text-bull";
  if (n < 0) return "text-bear";
  return "text-muted";
}
