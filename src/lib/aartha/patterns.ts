import type { Bias, Candle, CandlePatternHit } from "./types";

function body(c: Candle): number {
  return Math.abs(c.close - c.open);
}
function range(c: Candle): number {
  return Math.max(c.high - c.low, 1e-9);
}
function upperWick(c: Candle): number {
  return c.high - Math.max(c.open, c.close);
}
function lowerWick(c: Candle): number {
  return Math.min(c.open, c.close) - c.low;
}
function bull(c: Candle): boolean {
  return c.close > c.open;
}

export function detectPattern(
  candles: Candle[],
  trend: Bias,
  rvolLast: number | null,
): CandlePatternHit | null {
  if (candles.length < 4) return null;
  const c0 = candles[candles.length - 1];
  const c1 = candles[candles.length - 2];
  const c2 = candles[candles.length - 3];
  const avgRange = candles.slice(-20).reduce((s, c) => s + range(c), 0) / Math.min(20, candles.length);
  const br = body(c0) / range(c0);
  const uw = upperWick(c0);
  const lw = lowerWick(c0);
  const hits: Array<Omit<CandlePatternHit, "at" | "context" | "interpretation"> & { raw: number }> = [];

  if (br < 0.12) hits.push({ name: "Doji", bias: "neutral", raw: 1 - br });
  if (lw > body(c0) * 2 && uw < body(c0) && br < 0.4 && c0.close > c0.low + range(c0) * 0.6)
    hits.push({ name: "Hammer", bias: "bullish", raw: lw / range(c0) });
  if (uw > body(c0) * 2 && lw < body(c0) && br < 0.4)
    hits.push({ name: "Inverted Hammer", bias: "bullish", raw: uw / range(c0) });
  if (uw > body(c0) * 2 && lw < body(c0) * 0.5 && !bull(c0))
    hits.push({ name: "Shooting Star", bias: "bearish", raw: uw / range(c0) });
  if (lw > body(c0) * 2 && uw < body(c0) * 0.5 && !bull(c0) && trend === "bullish")
    hits.push({ name: "Hanging Man", bias: "bearish", raw: lw / range(c0) });
  if (bull(c0) && !bull(c1) && c0.open <= c1.close && c0.close >= c1.open && body(c0) > body(c1) * 1.05)
    hits.push({ name: "Bullish Engulfing", bias: "bullish", raw: body(c0) / Math.max(body(c1), 1e-9) });
  if (!bull(c0) && bull(c1) && c0.open >= c1.close && c0.close <= c1.open && body(c0) > body(c1) * 1.05)
    hits.push({ name: "Bearish Engulfing", bias: "bearish", raw: body(c0) / Math.max(body(c1), 1e-9) });
  if (!bull(c2) && br < 0.35 && bull(c0) && c0.close > (c2.open + c2.close) / 2)
    hits.push({ name: "Morning Star", bias: "bullish", raw: 1 });
  if (bull(c2) && br < 0.35 && !bull(c0) && c0.close < (c2.open + c2.close) / 2)
    hits.push({ name: "Evening Star", bias: "bearish", raw: 1 });
  if (body(c0) < body(c1) * 0.6 && c0.high <= c1.high && c0.low >= c1.low)
    hits.push({ name: "Harami", bias: bull(c0) ? "bullish" : "bearish", raw: 0.8 });
  if (c0.high < c1.high && c0.low > c1.low) hits.push({ name: "Inside Bar", bias: "neutral", raw: 0.7 });
  if (br > 0.85 && uw / range(c0) < 0.08 && lw / range(c0) < 0.08)
    hits.push({ name: "Marubozu", bias: bull(c0) ? "bullish" : "bearish", raw: br });
  if ((lw > range(c0) * 0.55 || uw > range(c0) * 0.55) && br < 0.35)
    hits.push({ name: "Pin Bar", bias: lw > uw ? "bullish" : "bearish", raw: Math.max(lw, uw) / range(c0) });
  if (c0.close > c1.high && bull(c0) && range(c0) > avgRange * 1.1)
    hits.push({ name: "Breakout candle", bias: "bullish", raw: range(c0) / avgRange });
  if (c0.close < c1.low && !bull(c0) && range(c0) > avgRange * 1.1)
    hits.push({ name: "Breakdown candle", bias: "bearish", raw: range(c0) / avgRange });
  if ((lw > range(c0) * 0.45 && c0.close > c0.open) || (uw > range(c0) * 0.45 && c0.close < c0.open))
    hits.push({ name: "Rejection candle", bias: lw > uw ? "bullish" : "bearish", raw: 0.9 });

  if (!hits.length) return null;
  hits.sort((a, b) => b.raw - a.raw);
  const top = hits[0];
  let context: CandlePatternHit["context"] = "Weak";
  const volBoost = rvolLast != null && rvolLast > 1.3;
  const withTrend =
    (top.bias === "bullish" && trend === "bullish") || (top.bias === "bearish" && trend === "bearish");
  if (withTrend && volBoost) context = "Strong";
  else if (withTrend || volBoost) context = "Moderate";
  const interpretation =
    top.bias === "neutral"
      ? "Indecision — not a trade trigger on its own."
      : `${top.bias === "bullish" ? "Bullish" : "Bearish"} candlestick. Pattern alone never creates a trade.`;
  return {
    name: top.name,
    bias: top.bias,
    context,
    at: c0.time,
    interpretation,
  };
}
