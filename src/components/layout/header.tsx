"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Menu } from "lucide-react";
import { AarthaWordmark } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { SearchField } from "@/components/layout/command-search";
import { getMarketOverview } from "@/lib/server/market";
import { chgClass, clock, dataLabel, num, pct, sessionLabel } from "@/lib/aartha/format";
import { marketSession } from "@/lib/aartha/market-hours";
import { cn } from "@/lib/utils";

export function Header({
  onMenu,
  onSearch,
}: {
  onMenu: () => void;
  onSearch: () => void;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Math.floor(Date.now() / 1000));
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  const q = useQuery({
    queryKey: ["market"],
    queryFn: () => getMarketOverview(),
    refetchInterval: 20_000,
    enabled: now != null,
  });
  const m = q.data;
  const session = m?.session ?? marketSession();
  const mode = m?.dataMode ?? "delayed";

  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-border bg-surface px-3">
      <button
        type="button"
        className="flex size-10 items-center justify-center rounded-md text-muted hover:bg-elevated lg:hidden"
        onClick={onMenu}
        aria-label="Open navigation"
      >
        <Menu className="size-5" />
      </button>
      <AarthaWordmark />
      <div className="hidden min-w-0 flex-1 md:block">
        <SearchField onOpen={onSearch} />
      </div>
      <div className="ml-auto flex items-center gap-2 overflow-x-auto">
        <Badge variant={session === "open" ? "bull" : "muted"}>{sessionLabel(session)}</Badge>
        {m?.indices.map((i) => (
          <div key={i.key} className="hidden items-baseline gap-1 whitespace-nowrap xl:flex">
            <span className="text-micro tracking-wide text-subtle uppercase">{i.name.replace("NIFTY ", "")}</span>
            <span className="font-mono text-xs tabular">{num(i.price, 2)}</span>
            <span className={cn("font-mono text-micro tabular", chgClass(i.changePct))}>{pct(i.changePct)}</span>
          </div>
        ))}
        {m ? (
          <div className="hidden items-baseline gap-1 whitespace-nowrap lg:flex">
            <span className="text-micro text-subtle uppercase">Breadth</span>
            <span className="font-mono text-xs tabular text-bull">{m.advances}</span>
            <span className="text-subtle">/</span>
            <span className="font-mono text-xs tabular text-bear">{m.declines}</span>
          </div>
        ) : null}
        {m ? (
          <div className="hidden items-baseline gap-1 whitespace-nowrap 2xl:flex">
            <span className="text-micro text-subtle uppercase">Regime</span>
            <span className="text-xs text-fg">{m.regime}</span>
          </div>
        ) : null}
        <Badge variant={mode === "delayed" ? "warn" : mode === "demo" ? "warn" : "bear"}>
          {dataLabel(mode)}
        </Badge>
        <span suppressHydrationWarning className="hidden font-mono text-micro text-subtle tabular sm:inline">
          {now ? clock(m?.updatedAt ?? now) : "—"}
        </span>
      </div>
    </header>
  );
}
