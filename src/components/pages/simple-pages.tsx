"use client";

import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getBacktest, getChart, getLowPrice, getMarketOverview, getOpportunities, getQuotes } from "@/lib/server/market";
import { OpportunityTable, QuoteTable } from "@/components/tables/opportunity-table";
import { MarginCalculator } from "@/components/calc/margin-tools";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { searchStocks, UNIVERSE } from "@/lib/aartha/universe";
import { useWatchlist } from "@/lib/store/watchlist";
import { useJournal } from "@/lib/store/journal";
import { useSettings } from "@/lib/store/settings";
import { WATCH_LABEL, type OpportunityRow, type Timeframe, type WatchCategory } from "@/lib/aartha/types";
import { inr, pct } from "@/lib/aartha/format";
import { useMounted } from "@/lib/use-mounted";

export function SearchPage() {
  const [q, setQ] = useState("");
  const nav = useNavigate();
  const results = searchStocks(q, 20);
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-xl font-medium">Search</h1>
      <Input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="NSE symbol, BSE code or company name"
      />
      <div className="divide-y divide-border rounded-xl border border-border">
        {results.map((s) => (
          <button
            key={s.symbol}
            type="button"
            className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-elevated"
            onClick={() => void nav({ to: "/analyse/$symbol", params: { symbol: s.symbol } })}
          >
            <span>
              <span className="font-mono">{s.symbol}</span>
              <span className="ml-2 text-sm text-muted">{s.name}</span>
            </span>
            <span className="text-micro text-subtle uppercase">{s.sector}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function MarketPage() {
  const mounted = useMounted();
  const q = useQuery({
    queryKey: ["market"],
    queryFn: () => getMarketOverview(),
    refetchInterval: 20_000,
    enabled: mounted,
  });
  const m = q.data;
  const sectors = useMemo(() => {
    const map = new Map<string, { n: number; chg: number }>();
    for (const x of m?.quotes ?? []) {
      const info = UNIVERSE.find((u) => u.symbol === x.symbol);
      const sec = info?.sector ?? "Other";
      const cur = map.get(sec) ?? { n: 0, chg: 0 };
      cur.n += 1;
      cur.chg += x.changePct;
      map.set(sec, cur);
    }
    return [...map.entries()]
      .map(([k, v]) => ({ sector: k, avg: v.chg / v.n, n: v.n }))
      .sort((a, b) => b.avg - a.avg);
  }, [m]);
  return (
    <div className="space-y-5 p-6">
      <h1 className="text-xl font-medium">Market</h1>
      <p className="text-sm text-muted">{m?.regimeNote}</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {sectors.map((s) => (
          <div key={s.sector} className="rounded-xl border border-border bg-surface p-3">
            <div className="text-xs text-muted">{s.sector}</div>
            <div className="font-mono tabular">{pct(s.avg)}</div>
          </div>
        ))}
      </div>
      {m ? <QuoteTable rows={m.quotes} /> : <Skeleton className="h-96" />}
    </div>
  );
}

export function OpportunitiesPage() {
  const mounted = useMounted();
  const q = useQuery({
    queryKey: ["opps"],
    queryFn: () => getOpportunities(),
    refetchInterval: 90_000,
    enabled: mounted,
  });
  return (
    <div className="space-y-4 p-6">
      <h1 className="text-xl font-medium">Opportunities</h1>
      <p className="text-sm text-muted">
        Ranked by master score, then model agreement. Absence of a row is a valid answer — AARTHA does not force trades.
      </p>
      {q.isLoading ? <Skeleton className="h-96" /> : <OpportunityTable rows={q.data ?? []} />}
    </div>
  );
}

export function BreakoutsPage() {
  return (
    <ScanFilterPage
      title="Breakouts"
      pred={(r) => r.setup === "breakout" || r.status === "breakout-watch"}
    />
  );
}

export function MomentumPage() {
  return (
    <ScanFilterPage
      title="Momentum"
      pred={(r) => r.setup === "momentum" || (r.rvol != null && r.rvol > 1.4)}
    />
  );
}

function ScanFilterPage({
  title,
  pred,
}: {
  title: string;
  pred: (r: OpportunityRow) => boolean;
}) {
  const mounted = useMounted();
  const q = useQuery({
    queryKey: ["opps"],
    queryFn: () => getOpportunities(),
    refetchInterval: 90_000,
    enabled: mounted,
  });
  const rows = (q.data ?? []).filter(pred);
  return (
    <div className="space-y-4 p-6">
      <h1 className="text-xl font-medium">{title}</h1>
      {q.isLoading ? <Skeleton className="h-96" /> : <OpportunityTable rows={rows} />}
    </div>
  );
}

export function WatchlistPage() {
  const mounted = useMounted();
  const watch = useWatchlist();
  const [cat, setCat] = useState<WatchCategory>("my");
  const symbols = watch.inCategory(cat).map((i) => i.symbol);
  const q = useQuery({
    queryKey: ["quotes", symbols.join(",")],
    queryFn: () => getQuotes({ data: { symbols: symbols.length ? symbols : ["RELIANCE"] } }),
    enabled: mounted && symbols.length > 0,
  });
  return (
    <div className="space-y-4 p-6">
      <h1 className="text-xl font-medium">Watchlist</h1>
      <div className="flex flex-wrap gap-1">
        {(Object.keys(WATCH_LABEL) as WatchCategory[]).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`h-8 rounded-md px-3 text-xs ${cat === c ? "bg-elevated text-fg" : "text-muted"}`}
          >
            {WATCH_LABEL[c]}
          </button>
        ))}
      </div>
      {symbols.length && q.data ? (
        <QuoteTable rows={q.data.quotes.filter((x) => symbols.includes(x.symbol))} />
      ) : (
        <p className="text-sm text-muted">Nothing in this list yet. Open a chart and star it.</p>
      )}
    </div>
  );
}

export function LowPricePage() {
  const mounted = useMounted();
  const threshold = useSettings((s) => s.lowPriceThreshold);
  const set = useSettings((s) => s.set);
  const q = useQuery({
    queryKey: ["low", threshold],
    queryFn: () => getLowPrice({ data: { threshold } }),
    refetchInterval: 45_000,
    enabled: mounted,
  });
  return (
    <div className="space-y-4 p-6">
      <h1 className="text-xl font-medium">Low price stocks</h1>
      <p className="text-sm text-muted">
        Not every cheap name is a penny stock. Liquidity, spread and unusual volume are flagged on the analysis desk.
      </p>
      <div className="flex flex-wrap gap-2">
        {[20, 50, 100, 200].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => set({ lowPriceThreshold: n })}
            className={`h-9 rounded-md px-3 text-sm ${threshold === n ? "bg-accent text-accent-fg" : "bg-elevated"}`}
          >
            Below ₹{n}
          </button>
        ))}
      </div>
      {q.isLoading ? <Skeleton className="h-96" /> : <QuoteTable rows={q.data?.quotes ?? []} />}
    </div>
  );
}

export function ModelsPage() {
  const mounted = useMounted();
  const q = useQuery({
    queryKey: ["chart", "RELIANCE", "5m"],
    queryFn: () => getChart({ data: { symbol: "RELIANCE", timeframe: "5m" } }),
    enabled: mounted,
  });
  const analysis = q.data?.analysis ?? null;
  return (
    <div className="space-y-4 p-6">
      <h1 className="text-xl font-medium">Quant models</h1>
      <p className="max-w-2xl text-sm text-muted">
        Each model votes independently on the currently loaded sample. Probabilities are only shown when they were
        estimated from this symbol's own history. There is no fabricated track record.
      </p>
      {analysis ? (
        <div className="grid gap-2 md:grid-cols-2">
          {analysis.models.map((m) => (
            <div key={m.id} className="rounded-xl border border-border bg-surface p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm">{m.name}</h2>
                <Badge variant={m.available ? "accent" : "warn"}>{m.available ? m.bias : "withheld"}</Badge>
              </div>
              <p className="mt-2 text-xs text-muted">{m.summary}</p>
              {m.unavailableReason ? <p className="mt-2 text-2xs text-warn">{m.unavailableReason}</p> : null}
            </div>
          ))}
        </div>
      ) : (
        <Skeleton className="h-96" />
      )}
    </div>
  );
}

export function MarginPage() {
  return (
    <div className="space-y-4 p-6">
      <h1 className="text-xl font-medium">Margin calculator</h1>
      <MarginCalculator />
    </div>
  );
}

export function SizingPage() {
  return (
    <div className="space-y-4 p-6">
      <h1 className="text-xl font-medium">Position sizing</h1>
      <p className="max-w-2xl text-sm text-muted">
        Recommended quantity uses your max risk % and stop distance. Maximum quantity uses buying power only — it is not
        a recommended size.
      </p>
      <MarginCalculator />
    </div>
  );
}

export function JournalPage() {
  const j = useJournal();
  return (
    <div className="space-y-4 p-6">
      <h1 className="text-xl font-medium">Trade journal</h1>
      {!j.entries.length ? (
        <p className="text-sm text-muted">No journal rows yet. Send a setup from the analysis desk.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-surface text-micro text-subtle uppercase">
              <tr>
                {["Symbol", "Side", "Entry", "SL", "T1", "Qty", "Result", ""].map((h) => (
                  <th key={h} className="px-3 py-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {j.entries.map((e) => (
                <tr key={e.id} className="border-t border-border">
                  <td className="px-3 py-2 font-mono">{e.symbol}</td>
                  <td className="px-3 py-2">{e.side}</td>
                  <td className="px-3 py-2 font-mono">{inr(e.entry)}</td>
                  <td className="px-3 py-2 font-mono">{inr(e.stop)}</td>
                  <td className="px-3 py-2 font-mono">{inr(e.t1)}</td>
                  <td className="px-3 py-2 font-mono">{e.qty}</td>
                  <td className="px-3 py-2">{e.result}</td>
                  <td className="px-3 py-2">
                    {e.result === "open" ? (
                      <Button size="sm" variant="outline" onClick={() => j.close(e.id, e.t1, "t1")}>
                        Mark T1
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function BacktestPage() {
  const mounted = useMounted();
  const [symbol, setSymbol] = useState("RELIANCE");
  const [tf, setTf] = useState<Timeframe>("15m");
  const [slip, setSlip] = useState(0.05);
  const [cost, setCost] = useState(0);
  const [minScore, setMinScore] = useState(65);
  const result = useQuery({
    queryKey: ["backtest", symbol, tf, slip, cost, minScore],
    queryFn: () =>
      getBacktest({
        data: { symbol, timeframe: tf, slippage: slip, costPerTrade: cost, minScore },
      }),
    enabled: mounted && symbol.length >= 3,
  });

  return (
    <div className="space-y-4 p-6">
      <h1 className="text-xl font-medium">Backtesting</h1>
      <p className="max-w-2xl text-sm text-muted">
        Walk-forward on the bars we actually have for this symbol. No look-ahead. Results are not an audited live
        record.
      </p>
      <div className="grid gap-3 md:grid-cols-5">
        <div>
          <Label>Symbol</Label>
          <Input className="mt-1" value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} />
        </div>
        <div>
          <Label>Timeframe</Label>
          <Input className="mt-1" value={tf} onChange={(e) => setTf(e.target.value as Timeframe)} />
        </div>
        <div>
          <Label>Slippage ₹</Label>
          <Input className="mt-1" type="number" value={slip} onChange={(e) => setSlip(Number(e.target.value))} />
        </div>
        <div>
          <Label>Cost / trade ₹</Label>
          <Input className="mt-1" type="number" value={cost} onChange={(e) => setCost(Number(e.target.value))} />
        </div>
        <div>
          <Label>Min score</Label>
          <Input className="mt-1" type="number" value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} />
        </div>
      </div>
      {result.isLoading || !result.data ? (
        <Skeleton className="h-48" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat k="Trades" v={String(result.data.trades)} />
          <Stat k="Win rate" v={result.data.winRate != null ? `${Math.round(result.data.winRate * 100)}%` : "—"} />
          <Stat k="Profit factor" v={result.data.profitFactor != null ? result.data.profitFactor.toFixed(2) : "—"} />
          <Stat k="Max DD (₹/sh sum)" v={result.data.maxDD != null ? inr(result.data.maxDD) : "—"} />
          <Stat k="Avg win" v={inr(result.data.avgWin)} />
          <Stat k="Avg loss" v={inr(result.data.avgLoss)} />
          <Stat k="T1 hits" v={String(result.data.t1Hits)} />
          <Stat k="SL hits" v={String(result.data.slHits)} />
          <p className="sm:col-span-2 text-xs text-muted lg:col-span-4">{result.data.note}</p>
        </div>
      )}
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <div className="text-micro text-subtle uppercase">{k}</div>
      <div className="font-mono tabular">{v}</div>
    </div>
  );
}

export function SettingsPage() {
  const s = useSettings();
  return (
    <div className="mx-auto max-w-xl space-y-5 p-6">
      <h1 className="text-xl font-medium">Settings</h1>
      <Num label="Minimum AI score" value={s.minAiScore} onChange={(n) => s.set({ minAiScore: n })} />
      <Num label="Minimum model agreement" value={s.minAgreement} onChange={(n) => s.set({ minAgreement: n })} />
      <Num label="Preferred move min ₹" value={s.preferredMoveMin} onChange={(n) => s.set({ preferredMoveMin: n })} />
      <Num label="Preferred move max ₹" value={s.preferredMoveMax} onChange={(n) => s.set({ preferredMoveMax: n })} />
      <Num label="Max risk %" value={s.maxRiskPct} onChange={(n) => s.set({ maxRiskPct: n })} />
      <Num label="Preferred leverage" value={s.preferredLeverage} onChange={(n) => s.set({ preferredLeverage: n })} />
      <Num label="Capital ₹" value={s.capital} onChange={(n) => s.set({ capital: n })} />
      <Num label="Low-price threshold ₹" value={s.lowPriceThreshold} onChange={(n) => s.set({ lowPriceThreshold: n })} />
      <div>
        <Label>Broker (for warnings only)</Label>
        <div className="mt-2 flex flex-wrap gap-1">
          {(["zerodha", "upstox", "angel", "dhan", "fyers", "other"] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => s.set({ broker: b })}
              className={`h-8 rounded-md px-3 text-xs capitalize ${s.broker === b ? "bg-accent text-accent-fg" : "bg-elevated"}`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <Label>Chart overlays</Label>
        {(Object.keys(s.overlays) as Array<keyof typeof s.overlays>).map((k) => (
          <div key={k} className="flex items-center justify-between">
            <span className="text-sm capitalize">{k}</span>
            <Switch checked={s.overlays[k]} onCheckedChange={(v) => s.setOverlay(k, v)} />
          </div>
        ))}
      </div>
    </div>
  );
}

function Num({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input className="mt-1" type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}
