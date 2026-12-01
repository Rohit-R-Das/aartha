"use client";

import { useState } from "react";
import type { Analysis } from "@/lib/aartha/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { biasClass, clockHm, inr, num, rrFmt, volFmt } from "@/lib/aartha/format";
import { explainSetup } from "@/lib/server/explain";
import { cn } from "@/lib/utils";
import { useSettings } from "@/lib/store/settings";

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-md bg-surface p-2">
      <div className="text-micro tracking-wide text-subtle uppercase">{k}</div>
      <div className="mt-0.5 font-mono text-sm tabular">{v}</div>
    </div>
  );
}

export function AnalysisTabs({ analysis }: { analysis: Analysis }) {
  const [llm, setLlm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const capital = useSettings((s) => s.capital);
  const lev = useSettings((s) => s.preferredLeverage);
  const risk = useSettings((s) => s.maxRiskPct);

  async function ask() {
    setBusy(true);
    setErr(null);
    const facts = [
      `STOCK ${analysis.symbol} ${analysis.name}`,
      `PRICE ${analysis.lastPrice} CHANGE ${analysis.changePct.toFixed(2)}%`,
      `REGIME ${analysis.marketRegime} TREND ${analysis.trend} SETUP ${analysis.plan.setup}`,
      `ENTRY ${analysis.plan.entryLow}-${analysis.plan.entryHigh} T1 ${analysis.plan.t1} T2 ${analysis.plan.t2} SL ${analysis.plan.stop}`,
      `MOVE ${analysis.plan.expectedMove} RR ${analysis.plan.rr} SCORE ${analysis.masterScore}/100 AGREEMENT ${analysis.agreement}/11 CONFLICT ${analysis.conflict}`,
      `WHY ${analysis.why}`,
      `INVALIDATION ${analysis.invalidationWhy}`,
      `MODELS ${analysis.models.map((m) => `${m.name}:${m.bias}${m.available ? "" : "(n/a)"}`).join("; ")}`,
    ].join("\n");
    const res = await explainSetup({ data: { facts } });
    setBusy(false);
    if (!res.ok) setErr(res.error);
    else setLlm(res.text);
  }

  return (
    <Tabs defaultValue="why" className="flex min-h-0 flex-col">
      <TabsList className="w-full justify-start overflow-x-auto">
        <TabsTrigger value="why">Why</TabsTrigger>
        <TabsTrigger value="technical">Technical</TabsTrigger>
        <TabsTrigger value="models">Models</TabsTrigger>
        <TabsTrigger value="structure">Structure</TabsTrigger>
        <TabsTrigger value="card">Trade card</TabsTrigger>
        <TabsTrigger value="monitor">Monitor</TabsTrigger>
        <TabsTrigger value="timeline">Timeline</TabsTrigger>
      </TabsList>
      <TabsContent value="why" className="mt-3 space-y-3">
        <div className="rounded-lg border border-border bg-surface p-3">
          <div className="text-micro tracking-wide text-subtle uppercase">Why this setup?</div>
          <p className="mt-2 text-sm leading-relaxed text-fg">{analysis.why}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-3">
          <div className="text-micro tracking-wide text-subtle uppercase">What can invalidate this?</div>
          <p className="mt-2 text-sm leading-relaxed text-fg">{analysis.invalidationWhy}</p>
        </div>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => void ask()}>
          {busy ? "Explaining…" : "Rewrite in plain language"}
        </Button>
        {err ? <p className="text-xs text-bear">{err}</p> : null}
        {llm ? <p className="rounded-lg bg-surface p-3 text-sm leading-relaxed text-muted">{llm}</p> : null}
      </TabsContent>
      <TabsContent value="technical" className="mt-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {analysis.technical.map((t) => (
            <div key={t.name} className="rounded-md bg-surface p-2">
              <div className="text-micro text-subtle">{t.name}</div>
              <div className="font-mono text-sm tabular">{t.value}</div>
              <div className={cn("text-micro uppercase", biasClass(t.bias))}>{t.bias}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          <Fact k="PDH" v={inr(analysis.levels.pdh)} />
          <Fact k="PDL" v={inr(analysis.levels.pdl)} />
          <Fact k="OR high" v={inr(analysis.levels.orh)} />
          <Fact k="OR low" v={inr(analysis.levels.orl)} />
          <Fact k="Day high" v={inr(analysis.levels.dayHigh)} />
          <Fact k="Day low" v={inr(analysis.levels.dayLow)} />
          <Fact k="Support" v={inr(analysis.levels.support)} />
          <Fact k="Resistance" v={inr(analysis.levels.resistance)} />
        </div>
        <p className="mt-3 text-xs text-muted">Technical score {analysis.technicalScore}/100 · {analysis.trend} trend.</p>
      </TabsContent>
      <TabsContent value="models" className="mt-3 grid gap-2 md:grid-cols-2">
        {analysis.models.map((m) => (
          <div key={m.id} className="rounded-lg border border-border bg-surface p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm">{m.name}</span>
              <Badge variant={m.bias === "bullish" ? "bull" : m.bias === "bearish" ? "bear" : m.bias === "uncertain" ? "warn" : "muted"}>
                {m.available ? m.bias : "n/a"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted">{m.summary}</p>
            {m.unavailableReason ? <p className="mt-1 text-2xs text-warn">{m.unavailableReason}</p> : null}
          </div>
        ))}
        <div className="rounded-lg border border-border bg-surface p-3 md:col-span-2">
          <div className="text-micro text-subtle uppercase">Markov next-state</div>
          {analysis.markov.available ? (
            <div className="mt-2 grid grid-cols-2 gap-1 md:grid-cols-5">
              {analysis.markov.next.map((n) => (
                <div key={n.state} className="rounded-md bg-bg p-2">
                  <div className="text-micro text-subtle">{n.state}</div>
                  <div className="font-mono text-sm tabular">{Math.round(n.p * 100)}%</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-xs text-muted">{analysis.markov.note}</p>
          )}
        </div>
      </TabsContent>
      <TabsContent value="structure" className="mt-3 space-y-3">
        <div className="rounded-lg bg-surface p-3">
          <div className="text-micro text-subtle uppercase">Dow Theory</div>
          <p className="mt-1 text-sm">
            {analysis.dow.structure}. {analysis.dow.last}
            {analysis.dow.reversal ? " Possible reversal." : ""}
          </p>
        </div>
        <div className="rounded-lg bg-surface p-3">
          <div className="text-micro text-subtle uppercase">Elliott Wave</div>
          <p className="mt-1 text-sm">{analysis.elliott.label}</p>
          {analysis.elliott.alternative ? <p className="mt-1 text-xs text-muted">{analysis.elliott.alternative}</p> : null}
        </div>
        <div className="rounded-lg bg-surface p-3">
          <div className="text-micro text-subtle uppercase">Fibonacci</div>
          {analysis.fib ? (
            <div className="mt-2 grid grid-cols-2 gap-1 md:grid-cols-4">
              {analysis.fib.levels.map((l) => (
                <div key={l.label} className="font-mono text-2xs tabular text-muted">
                  {l.label} · {inr(l.price)}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No reliable swing yet.</p>
          )}
        </div>
        {analysis.expectedRange ? (
          <p className="text-sm text-muted">
            Expected intraday range: {inr(analysis.expectedRange.low)} – {inr(analysis.expectedRange.high)} (model
            confidence {Math.round(analysis.expectedRange.confidence * 100)}%).
          </p>
        ) : null}
      </TabsContent>
      <TabsContent value="card" className="mt-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          <Fact k="Stock" v={analysis.symbol} />
          <Fact k="Current price" v={inr(analysis.lastPrice)} />
          <Fact k="Market regime" v={analysis.marketRegime} />
          <Fact k="Trend" v={analysis.trend} />
          <Fact k="Setup" v={analysis.plan.setup} />
          <Fact
            k="Entry zone"
            v={
              analysis.plan.entryLow != null
                ? `${inr(analysis.plan.entryLow)} – ${inr(analysis.plan.entryHigh)}`
                : "—"
            }
          />
          <Fact k="Target 1" v={inr(analysis.plan.t1)} />
          <Fact k="Target 2" v={inr(analysis.plan.t2)} />
          <Fact k="Stop loss" v={inr(analysis.plan.stop)} />
          <Fact k="Expected move" v={inr(analysis.plan.expectedMove)} />
          <Fact k="Risk/reward" v={rrFmt(analysis.plan.rr)} />
          <Fact k="Master AI score" v={`${analysis.masterScore}/100`} />
          <Fact
            k="Target 1 probability"
            v={analysis.ml.t1BeforeSl != null ? `${Math.round(analysis.ml.t1BeforeSl * 100)}%` : "Insufficient data"}
          />
          <Fact
            k="Stop loss probability"
            v={analysis.ml.slBeforeT1 != null ? `${Math.round(analysis.ml.slBeforeT1 * 100)}%` : "Insufficient data"}
          />
          <Fact k="Model agreement" v={`${analysis.agreement}/${analysis.agreementTotal}`} />
          <Fact k="Model conflict" v={analysis.conflict ? "Yes" : "No"} />
          <Fact k="Confirmation" v={analysis.plan.confirmation} />
          <Fact k="Invalidation" v={analysis.plan.invalidationText} />
          <Fact
            k="Risk"
            v={analysis.riskFlags.manipulationRisk ? "High" : analysis.volatility === "high" ? "High" : analysis.volatility === "low" ? "Low" : "Medium"}
          />
          <Fact k="Data" v={analysis.dataMode.toUpperCase()} />
        </div>
      </TabsContent>
      <TabsContent value="monitor" className="mt-3 space-y-3">
        <Monitor analysis={analysis} capital={capital} lev={lev} risk={risk} />
      </TabsContent>
      <TabsContent value="timeline" className="mt-3">
        <ol className="space-y-2">
          {analysis.timeline.map((e, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span className="w-12 shrink-0 font-mono text-2xs text-subtle tabular">{clockHm(e.time)}</span>
              <span>{e.label}</span>
            </li>
          ))}
          {!analysis.timeline.length ? <p className="text-sm text-muted">No session events yet.</p> : null}
        </ol>
      </TabsContent>
    </Tabs>
  );
}

function Monitor({
  analysis,
  capital,
  lev,
  risk,
}: {
  analysis: Analysis;
  capital: number;
  lev: number;
  risk: number;
}) {
  const p = analysis.plan;
  const price = analysis.lastPrice;
  const entry = p.preferred ?? price;
  const qtyRisk = p.riskPerShare && p.riskPerShare > 0 ? Math.floor((capital * risk) / 100 / p.riskPerShare) : 0;
  const buying = capital * lev;
  const maxQty = Math.floor(buying / price);
  const qty = qtyRisk;
  const pnlShare = p.side === "short" ? entry - price : price - entry;
  const pnl = pnlShare * qty;
  const distT = p.t1 != null ? Math.abs(p.t1 - price) : null;
  const distS = p.stop != null ? Math.abs(price - p.stop) : null;
  const span = p.t1 != null && p.stop != null ? Math.abs(p.t1 - p.stop) : null;
  const progress = span && p.stop != null ? Math.abs(price - p.stop) / span : 0;
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      <Fact k="Last" v={inr(price)} />
      <Fact k="P&L / share" v={`${pnlShare >= 0 ? "+" : ""}${inr(Math.abs(pnlShare)).replace("₹", "₹")}`} />
      <Fact k="Total P&L (rec. qty)" v={inr(pnl)} />
      <Fact k="Dist. to T1" v={inr(distT)} />
      <Fact k="Dist. to SL" v={inr(distS)} />
      <Fact k="Progress" v={`${Math.round(clamp01(progress) * 100)}%`} />
      <Fact k="Max qty @ leverage" v={String(maxQty)} />
      <Fact k="Recommended qty" v={String(qty)} />
      <p className="col-span-2 text-2xs text-muted md:col-span-4">
        Leverage determines buying capacity. Stop-loss risk determines sensible position size. Theoretical / illustrative
        leverage — verify actual margin with your broker before placing an order.
      </p>
    </div>
  );
}

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

export function StockHero({ analysis }: { analysis: Analysis }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-medium tracking-tight">{analysis.symbol}</h1>
          <span className="text-xs text-muted">{analysis.name}</span>
          <Badge variant="muted">{analysis.sector}</Badge>
        </div>
        <div className="mt-1 flex flex-wrap gap-3 text-2xs text-muted">
          <span>
            Vol {volFmt(analysis.volume)}
            {analysis.relativeVolume != null ? ` · RVOL ${num(analysis.relativeVolume)}` : ""}
          </span>
          <span className={biasClass(analysis.trend)}>Trend {analysis.trend}</span>
          <span>Vol regime {analysis.volatility}</span>
          <span>
            Sector {analysis.sectorTrend} · {analysis.sectorConfirmation}
          </span>
        </div>
      </div>
      {analysis.riskFlags.notes.length ? (
        <div className="max-w-sm text-2xs text-warn">{analysis.riskFlags.notes.join(" ")}</div>
      ) : null}
    </div>
  );
}
