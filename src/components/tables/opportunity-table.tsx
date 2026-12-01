"use client";

import { Link } from "@tanstack/react-router";
import type { OpportunityRow } from "@/lib/aartha/types";
import { Badge } from "@/components/ui/badge";
import { biasClass, inr, pct, rrFmt, statusLabel, volFmt } from "@/lib/aartha/format";
import { cn } from "@/lib/utils";

export function OpportunityTable({ rows }: { rows: OpportunityRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[880px] text-left text-sm">
        <thead className="bg-surface text-micro tracking-wide text-subtle uppercase">
          <tr>
            {["Stock", "Price", "Change", "Trend", "Setup", "Entry", "Target", "SL", "R:R", "AI", "Status"].map(
              (h) => (
                <th key={h} className="px-3 py-2 font-medium">
                  {h}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.symbol} className="border-t border-border hover:bg-elevated/40">
              <td className="px-3 py-2">
                <Link to="/analyse/$symbol" params={{ symbol: r.symbol }} className="font-mono text-accent">
                  {r.symbol}
                </Link>
                <div className="text-micro text-subtle">{r.sector}</div>
              </td>
              <td className="px-3 py-2 font-mono tabular">{inr(r.price)}</td>
              <td className={cn("px-3 py-2 font-mono tabular", biasClass(r.changePct >= 0 ? "bullish" : "bearish"))}>
                {pct(r.changePct)}
              </td>
              <td className={cn("px-3 py-2", biasClass(r.trend))}>{r.trend}</td>
              <td className="px-3 py-2">{r.setup}</td>
              <td className="px-3 py-2 font-mono tabular">{inr(r.entry)}</td>
              <td className="px-3 py-2 font-mono tabular">{inr(r.t1)}</td>
              <td className="px-3 py-2 font-mono tabular">{inr(r.sl)}</td>
              <td className="px-3 py-2 font-mono tabular">{rrFmt(r.rr)}</td>
              <td className="px-3 py-2 font-mono tabular">{r.masterScore}</td>
              <td className="px-3 py-2">
                <Badge variant={r.conflict ? "warn" : r.status === "entry-triggered" ? "bull" : "muted"}>
                  {statusLabel(r.status)}
                </Badge>
                <div className="max-w-48 truncate text-micro text-subtle">{r.statusNote}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length ? <p className="p-6 text-center text-sm text-muted">No names in this filter.</p> : null}
    </div>
  );
}

export function QuoteTable({
  rows,
}: {
  rows: Array<{ symbol: string; name?: string; price: number; changePct: number; volume: number; sector?: string }>;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-micro tracking-wide text-subtle uppercase">
          <tr>
            <th className="px-3 py-2">Stock</th>
            <th className="px-3 py-2">Price</th>
            <th className="px-3 py-2">Change</th>
            <th className="px-3 py-2">Volume</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.symbol} className="border-t border-border hover:bg-elevated/40">
              <td className="px-3 py-2">
                <Link to="/analyse/$symbol" params={{ symbol: r.symbol }} className="font-mono text-accent">
                  {r.symbol}
                </Link>
                <div className="text-micro text-subtle">{r.name ?? r.sector}</div>
              </td>
              <td className="px-3 py-2 font-mono tabular">{inr(r.price)}</td>
              <td className={cn("px-3 py-2 font-mono tabular", biasClass(r.changePct >= 0 ? "bullish" : "bearish"))}>
                {pct(r.changePct)}
              </td>
              <td className="px-3 py-2 font-mono tabular text-muted">{volFmt(r.volume)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
