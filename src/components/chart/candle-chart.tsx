"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Analysis, Candle, Timeframe, UserSettings } from "@/lib/aartha/types";
import { Button } from "@/components/ui/button";
import { TIMEFRAMES } from "@/lib/aartha/types";
import { cn } from "@/lib/utils";
import { Maximize2 } from "lucide-react";
import { sanitizeCandles } from "@/lib/aartha/market-hours";
import { inr } from "@/lib/aartha/format";

const BULL = "#3dba8a";
const BEAR = "#d15b5b";
const GRID = "#141922";
const TEXT = "#8b929c";
const BG = "#08090b";
const ACCENT = "#2f9e8f";

export function TimeframeBar({
  value,
  onChange,
}: {
  value: Timeframe;
  onChange: (tf: Timeframe) => void;
}) {
  return (
    <div className="flex flex-wrap gap-0.5">
      {TIMEFRAMES.map((tf) => (
        <button
          key={tf}
          type="button"
          onClick={() => onChange(tf)}
          className={cn(
            "h-7 min-w-9 rounded-md px-2 font-mono text-2xs",
            value === tf ? "bg-elevated text-fg" : "text-muted hover:text-fg",
          )}
        >
          {tf}
        </button>
      ))}
    </div>
  );
}

export function OverlayToggles({
  overlays,
  onToggle,
}: {
  overlays: UserSettings["overlays"];
  onToggle: (k: keyof UserSettings["overlays"]) => void;
}) {
  const keys = Object.keys(overlays) as Array<keyof UserSettings["overlays"]>;
  return (
    <div className="flex flex-wrap gap-1">
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onToggle(k)}
          className={cn(
            "h-7 rounded-md px-2 text-micro tracking-wide uppercase",
            overlays[k] ? "bg-accent/15 text-accent" : "text-subtle hover:text-fg",
          )}
        >
          {k}
        </button>
      ))}
    </div>
  );
}

function fmtTime(t: number): string {
  const d = new Date(t * 1000);
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function CandleChart({
  candles,
  analysis,
  overlays,
}: {
  candles: Candle[];
  analysis: Analysis | null;
  overlays: UserSettings["overlays"];
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const data = useMemo(() => sanitizeCandles(candles).slice(-240), [candles]);
  const view = useRef({ a: 0, b: 0 });
  const drag = useRef<{ x: number; a: number; b: number } | null>(null);
  const [hover, setHover] = useState<{ i: number; y: number } | null>(null);

  useEffect(() => {
    view.current = { a: 0, b: Math.max(0, data.length) };
  }, [data.length, data[0]?.time, data[data.length - 1]?.time]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = wrap.current;
    if (!canvas || !host || data.length < 2) return;

    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);

      const padL = 8;
      const padR = 58;
      const padT = 12;
      const padB = overlays.volume ? 64 : 28;
      const plotW = Math.max(10, w - padL - padR);
      const plotH = Math.max(10, h - padT - padB);

      let { a, b } = view.current;
      a = Math.max(0, Math.min(a, data.length - 2));
      b = Math.max(a + 8, Math.min(data.length, b || data.length));
      view.current = { a, b };
      const vis = data.slice(a, b);
      if (vis.length < 2) return;

      let lo = Math.min(...vis.map((c) => c.low));
      let hi = Math.max(...vis.map((c) => c.high));
      const lv = analysis?.levels;
      const extras: number[] = [];
      if (overlays.ema9 && lv?.ema9) extras.push(lv.ema9);
      if (overlays.ema20 && lv?.ema20) extras.push(lv.ema20);
      if (overlays.ema50 && lv?.ema50) extras.push(lv.ema50);
      if (overlays.vwap && lv?.vwap) extras.push(lv.vwap);
      if (overlays.levels) {
        if (lv?.support) extras.push(lv.support);
        if (lv?.resistance) extras.push(lv.resistance);
      }
      if (analysis?.plan.preferred) extras.push(analysis.plan.preferred);
      if (analysis?.plan.t1) extras.push(analysis.plan.t1);
      if (analysis?.plan.stop) extras.push(analysis.plan.stop);
      for (const x of extras) {
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
      const span = hi - lo || 1;
      lo -= span * 0.04;
      hi += span * 0.04;
      const yOf = (p: number) => padT + ((hi - p) / (hi - lo)) * plotH;
      const slot = plotW / vis.length;
      const bodyW = Math.max(1.2, Math.min(9, slot * 0.62));

      ctx.strokeStyle = GRID;
      ctx.lineWidth = 1;
      ctx.font = "10px IBM Plex Mono, ui-monospace, monospace";
      ctx.fillStyle = TEXT;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let g = 0; g < 5; g++) {
        const p = lo + ((hi - lo) * g) / 4;
        const y = yOf(p);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(w - padR, y);
        ctx.stroke();
        ctx.fillText(p.toFixed(2), w - 6, y);
      }

      const volMax = Math.max(1, ...vis.map((c) => c.volume));
      if (overlays.volume) {
        const volH = 36;
        const volTop = h - padB + 8;
        for (let i = 0; i < vis.length; i++) {
          const c = vis[i];
          const x = padL + (i + 0.5) * slot;
          const vh = (c.volume / volMax) * volH;
          ctx.fillStyle = c.close >= c.open ? "rgba(61,186,138,0.35)" : "rgba(209,91,91,0.35)";
          ctx.fillRect(x - bodyW / 2, volTop + volH - vh, bodyW, vh);
        }
      }

      for (let i = 0; i < vis.length; i++) {
        const c = vis[i];
        const x = padL + (i + 0.5) * slot;
        const bull = c.close >= c.open;
        ctx.strokeStyle = bull ? BULL : BEAR;
        ctx.fillStyle = bull ? BULL : BEAR;
        ctx.beginPath();
        ctx.moveTo(x, yOf(c.high));
        ctx.lineTo(x, yOf(c.low));
        ctx.stroke();
        const top = yOf(Math.max(c.open, c.close));
        const bot = yOf(Math.min(c.open, c.close));
        ctx.fillRect(x - bodyW / 2, top, bodyW, Math.max(1, bot - top));
      }

      const line = (price: number | null | undefined, color: string, dash: number[], label: string) => {
        if (price == null || !Number.isFinite(price)) return;
        const y = yOf(price);
        ctx.save();
        ctx.strokeStyle = color;
        ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(w - padR, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.textAlign = "right";
        if (label) ctx.fillText(label, w - padR - 4, y - 6);
        ctx.restore();
      };

      if (overlays.ema20) line(lv?.ema20, "#6aa7c8", [], "EMA20");
      if (overlays.ema50) line(lv?.ema50, "#7a88a0", [], "EMA50");
      if (overlays.ema9) line(lv?.ema9, "#c4a574", [], "EMA9");
      if (overlays.vwap) line(lv?.vwap, ACCENT, [3, 3], "VWAP");
      if (overlays.levels) {
        line(lv?.pdh, TEXT, [4, 3], "PDH");
        line(lv?.pdl, TEXT, [4, 3], "PDL");
        line(lv?.support, BULL, [2, 2], "S");
        line(lv?.resistance, BEAR, [2, 2], "R");
      }
      if (overlays.bb) {
        line(lv?.bbUpper, "rgba(106,167,200,0.7)", [2, 3], "BB");
        line(lv?.bbLower, "rgba(106,167,200,0.7)", [2, 3], "");
      }
      if (overlays.fib && analysis?.fib) {
        for (const lvl of analysis.fib.levels.slice(0, 5)) {
          line(lvl.price, "rgba(47,158,143,0.7)", [2, 4], lvl.label);
        }
      }
      const plan = analysis?.plan;
      line(plan?.preferred, "#e8eaee", [], "Entry");
      line(plan?.t1, BULL, [], "T1");
      line(plan?.stop, BEAR, [], "SL");

      if (hover && hover.i >= a && hover.i < b) {
        const i = hover.i - a;
        const c = vis[i];
        const x = padL + (i + 0.5) * slot;
        ctx.strokeStyle = "rgba(232,234,238,0.25)";
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.moveTo(padL, hover.y);
        ctx.lineTo(w - padR, hover.y);
        ctx.stroke();
        ctx.fillStyle = "#e8eaee";
        ctx.textAlign = "left";
        ctx.fillText(
          `${fmtTime(c.time)}  O ${c.open.toFixed(2)}  H ${c.high.toFixed(2)}  L ${c.low.toFixed(2)}  C ${c.close.toFixed(2)}`,
          padL + 8,
          10,
        );
      }

      ctx.fillStyle = TEXT;
      ctx.textAlign = "left";
      ctx.fillText(fmtTime(vis[0].time), padL, h - 8);
      ctx.textAlign = "right";
      ctx.fillText(fmtTime(vis[vis.length - 1].time), w - padR, h - 8);
    };

    draw();
    const onWin = () => draw();
    window.addEventListener("resize", onWin);
    return () => window.removeEventListener("resize", onWin);
  }, [data, overlays, analysis, hover]);

  return (
    <div
      ref={wrap}
      className="relative h-80 min-h-64 w-full overflow-hidden rounded-lg border border-border bg-bg lg:h-96"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
        onWheel={(e) => {
          e.preventDefault();
          const { a, b } = view.current;
          const len = b - a;
          const next = e.deltaY > 0 ? Math.min(data.length, Math.ceil(len * 1.15)) : Math.max(12, Math.floor(len * 0.85));
          const mid = (a + b) / 2;
          view.current = {
            a: Math.max(0, Math.round(mid - next / 2)),
            b: Math.min(data.length, Math.round(mid + next / 2)),
          };
          setHover((h) => (h ? { ...h } : { i: data.length - 1, y: 40 }));
        }}
        onPointerDown={(e) => {
          (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, a: view.current.a, b: view.current.b };
        }}
        onPointerMove={(e) => {
          const host = wrap.current;
          if (!host) return;
          const rect = host.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const padL = 8;
          const padR = 58;
          const plotW = Math.max(10, rect.width - padL - padR);
          const { a, b } = view.current;
          const visN = Math.max(1, b - a);
          const i = a + Math.min(visN - 1, Math.max(0, Math.floor(((x - padL) / plotW) * visN)));
          setHover({ i, y: e.clientY - rect.top });
          if (drag.current) {
            const slot = plotW / visN;
            const dx = e.clientX - drag.current.x;
            const shift = Math.round(-dx / Math.max(1, slot));
            const span = drag.current.b - drag.current.a;
            const na = Math.max(0, Math.min(data.length - span, drag.current.a + shift));
            view.current = { a: na, b: na + span };
          }
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerLeave={() => {
          drag.current = null;
          setHover(null);
        }}
      />
      {hover && data[hover.i] ? (
        <div className="pointer-events-none absolute top-2 right-12 rounded-md bg-elevated/90 px-2 py-1 font-mono text-2xs text-fg tabular">
          {inr(data[hover.i].close)}
        </div>
      ) : null}
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2 size-8"
        onClick={() => {
          const node = wrap.current;
          if (!node) return;
          if (document.fullscreenElement) void document.exitFullscreen();
          else void node.requestFullscreen();
        }}
        aria-label="Fullscreen chart"
      >
        <Maximize2 className="size-4" />
      </Button>
    </div>
  );
}
