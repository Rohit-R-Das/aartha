"use client";

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getMarketOverview, getOpportunities } from "@/lib/server/market";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { OpportunityTable, QuoteTable } from "@/components/tables/opportunity-table";
import { chgClass, dataLabel, num, pct } from "@/lib/aartha/format";
import { cn } from "@/lib/utils";
import { useWatchlist } from "@/lib/store/watchlist";
import { SearchField, CommandSearch } from "@/components/layout/command-search";
import { useMounted } from "@/lib/use-mounted";

export function DashboardPage() {
  const mounted = useMounted();
  const [search, setSearch] = useState(false);
  const market = useQuery({
    queryKey: ["market"],
    queryFn: () => getMarketOverview(),
    refetchInterval: 20_000,
    enabled: mounted,
  });
  const opps = useQuery({
    queryKey: ["opps"],
    queryFn: () => getOpportunities(),
    refetchInterval: 90_000,
    enabled: mounted,
  });
  const watch = useWatchlist();
  const m = market.data;

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-micro tracking-[0.22em] text-muted uppercase">AARTHA terminal</p>
          <h1 className="text-2xl font-medium tracking-tight">Search. Analyse. Wait for quality.</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Intraday intelligence for NSE cash — structure, models and risk. Not a buy/sell signal machine.
          </p>
        </div>
        <Badge variant={m?.dataMode === "delayed" ? "warn" : "muted"}>{m ? dataLabel(m.dataMode) : "…"}</Badge>
      </div>
      <div className="md:hidden">
        <SearchField onOpen={() => setSearch(true)} />
        <CommandSearch open={search} onOpenChange={setSearch} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {m?.indices.map((i) => (
          <div key={i.key} className="rounded-xl border border-border bg-surface p-4">
            <div className="text-micro tracking-wide text-subtle uppercase">{i.name}</div>
            <div className="mt-1 font-mono text-xl tabular">{num(i.price)}</div>
            <div className={cn("font-mono text-sm tabular", chgClass(i.changePct))}>{pct(i.changePct)}</div>
          </div>
        )) ??
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="text-micro text-subtle uppercase">Market breadth</div>
          <p className="mt-2 font-mono text-2xl tabular">
            <span className="text-bull">{m?.advances ?? "—"}</span>
            <span className="text-subtle"> / </span>
            <span className="text-bear">{m?.declines ?? "—"}</span>
          </p>
          <p className="text-xs text-muted">{m?.regimeNote}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="text-micro text-subtle uppercase">Regime</div>
          <p className="mt-2 text-xl">{m?.regime ?? "—"}</p>
          <p className="text-xs text-muted">Stock setups are discounted when they fight this tape.</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="text-micro text-subtle uppercase">Session</div>
          <p className="mt-2 text-xl uppercase">{m?.session ?? "—"}</p>
          <p className="text-xs text-muted">Yahoo Finance delayed tape. Never treated as live.</p>
        </div>
      </div>
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-medium">Ranked opportunities</h2>
          <Link to="/opportunities" className="text-xs text-accent">
            Open scanner
          </Link>
        </div>
        {opps.isLoading ? <Skeleton className="h-64" /> : <OpportunityTable rows={(opps.data ?? []).slice(0, 8)} />}
      </section>
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-medium">Watchlist snapshot</h2>
          <Link to="/watchlist" className="text-xs text-accent">
            Manage
          </Link>
        </div>
        <QuoteTable
          rows={(m?.quotes ?? [])
            .filter((q) => watch.items.some((w) => w.symbol === q.symbol))
            .slice(0, 8)
            .map((q) => ({ ...q }))}
        />
      </section>
    </div>
  );
}
