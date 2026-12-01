"use client";

import type { Analysis } from "@/lib/aartha/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { biasClass, inr, pct, rrFmt, statusLabel } from "@/lib/aartha/format";
import { cn } from "@/lib/utils";
import { useWatchlist } from "@/lib/store/watchlist";
import { useJournal } from "@/lib/store/journal";
import { useSettings } from "@/lib/store/settings";
import { Star } from "lucide-react";

function Row({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span className="text-micro tracking-wide text-subtle uppercase">{k}</span>
      <span className={cn("font-mono text-sm tabular", tone)}>{v}</span>
    </div>
  );
}

export function SetupPanel({ analysis }: { analysis: Analysis }) {
  const p = analysis.plan;
  const watch = useWatchlist();
  const journal = useJournal();
  const capital = useSettings((s) => s.capital);
  const riskPct = useSettings((s) => s.maxRiskPct);
  const riskAmt = capital * (riskPct / 100);
  const recQty =
    p.riskPerShare && p.riskPerShare > 0 ? Math.floor(riskAmt / p.riskPerShare) : 0;
  const starred = watch.has(analysis.symbol);

  return (
    <aside className="flex h-full min-h-0 flex-col gap-3 overflow-auto border-border bg-surface p-3 lg:border-l">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-mono text-sm">{analysis.symbol}</div>
          <div className="text-2xs text-muted">{analysis.name}</div>
        </div>
        <button
          type="button"
          onClick={() => (starred ? watch.remove(analysis.symbol) : watch.add(analysis.symbol))}
          className="size-10 text-muted hover:text-accent"
          aria-label="Watchlist"
        >
          <Star className={cn("size-4", starred && "fill-accent text-accent")} />
        </button>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-2xl tabular">{inr(analysis.lastPrice)}</span>
        <span className={cn("font-mono text-sm tabular", biasClass(analysis.changePct >= 0 ? "bullish" : "bearish"))}>
          {pct(analysis.changePct)}
        </span>
      </div>
      <div className="flex flex-wrap gap-1">
        <Badge variant={analysis.dataMode === "delayed" ? "warn" : "bear"}>{analysis.dataMode}</Badge>
        <Badge variant={analysis.trend === "bullish" ? "bull" : analysis.trend === "bearish" ? "bear" : "muted"}>
          {analysis.trend}
        </Badge>
        <Badge variant={analysis.conflict ? "warn" : "muted"}>{statusLabel(analysis.status)}</Badge>
      </div>
      <div className="rounded-lg bg-bg p-3">
        <div className="mb-2 flex items-end justify-between">
          <span className="text-micro tracking-wide text-subtle uppercase">Master AI score</span>
          <span className="font-mono text-xl tabular">{analysis.masterScore}<span className="text-xs text-muted">/100</span></span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-elevated">
          <div
            className="h-full bg-accent"
            style={{ width: `${analysis.masterScore}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between text-2xs text-muted">
          <span>
            Agreement {analysis.agreement}/{analysis.agreementTotal}
          </span>
          <span>{analysis.conflict ? "Conflict" : "Aligned"}</span>
        </div>
      </div>
      <div>
        <Row k="Setup" v={p.setup} />
        <Row k="Side" v={p.side} />
        <Row
          k="Entry zone"
          v={p.entryLow != null && p.entryHigh != null ? `${inr(p.entryLow)} – ${inr(p.entryHigh)}` : "—"}
        />
        <Row k="Preferred" v={inr(p.preferred)} />
        <Row k="Target 1" v={inr(p.t1)} tone="text-bull" />
        <Row k="Target 2" v={inr(p.t2)} tone="text-bull" />
        <Row k="Stop loss" v={inr(p.stop)} tone="text-bear" />
        <Row k="Expected move" v={p.expectedMove != null ? inr(p.expectedMove) : "—"} />
        <Row k="Risk/Reward" v={rrFmt(p.rr)} />
        <Row
          k="T1 probability"
          v={analysis.ml.t1BeforeSl != null ? `${Math.round(analysis.ml.t1BeforeSl * 100)}%` : "—"}
        />
        <Row
          k="SL probability"
          v={analysis.ml.slBeforeT1 != null ? `${Math.round(analysis.ml.slBeforeT1 * 100)}%` : "—"}
        />
        <Row k="Bayesian" v={analysis.bayesian.probability != null ? `${Math.round(analysis.bayesian.probability * 100)}%` : "—"} />
        <Row k="Recommended qty" v={recQty ? String(recQty) : "—"} />
      </div>
      <p className="text-2xs leading-relaxed text-muted">{analysis.statusNote}</p>
      {analysis.conflict ? (
        <p className="rounded-md bg-warn/10 p-2 text-2xs text-warn">{analysis.conflictReason}</p>
      ) : null}
      <Button
        variant="outline"
        size="sm"
        disabled={p.side === "none" || p.preferred == null || p.stop == null || p.t1 == null}
        onClick={() => {
          if (p.preferred == null || p.stop == null || p.t1 == null || p.side === "none") return;
          journal.add({
            symbol: analysis.symbol,
            name: analysis.name,
            side: p.side,
            entry: p.preferred,
            stop: p.stop,
            t1: p.t1,
            t2: p.t2 ?? undefined,
            qty: recQty || 1,
            notes: analysis.statusNote,
          });
        }}
      >
        Send to journal
      </Button>
    </aside>
  );
}
