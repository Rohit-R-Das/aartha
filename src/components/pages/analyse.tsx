"use client";

import { useMemo } from "react";
import { useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getChart } from "@/lib/server/market";
import { useSettings } from "@/lib/store/settings";
import { CandleChart, OverlayToggles, TimeframeBar } from "@/components/chart/candle-chart";
import { SetupPanel } from "@/components/analyse/setup-panel";
import { AnalysisTabs, StockHero } from "@/components/analyse/panels";
import { Skeleton } from "@/components/ui/skeleton";
import type { Timeframe } from "@/lib/aartha/types";
import { useMounted } from "@/lib/use-mounted";

export function AnalysePage() {
  const params = useParams({ strict: false }) as { symbol?: string };
  const symbol = (params.symbol ?? "RELIANCE").toUpperCase();
  const mounted = useMounted();
  const timeframe = useSettings((s) => s.timeframe);
  const overlays = useSettings((s) => s.overlays);
  const minAiScore = useSettings((s) => s.minAiScore);
  const minAgreement = useSettings((s) => s.minAgreement);
  const preferredMoveMin = useSettings((s) => s.preferredMoveMin);
  const preferredMoveMax = useSettings((s) => s.preferredMoveMax);
  const set = useSettings((s) => s.set);
  const setOverlay = useSettings((s) => s.setOverlay);

  const q = useQuery({
    queryKey: ["chart", symbol, timeframe, minAiScore, minAgreement, preferredMoveMin, preferredMoveMax],
    queryFn: () =>
      getChart({
        data: { symbol, timeframe, minAiScore, minAgreement, preferredMoveMin, preferredMoveMax },
      }),
    refetchInterval: 30_000,
    enabled: mounted,
  });

  const analysis = q.data?.analysis ?? null;
  const candles = useMemo(() => q.data?.candles.slice(-240) ?? [], [q.data?.candles]);

  if (q.isError) {
    return (
      <div className="p-6 text-sm text-bear">
        Could not load this symbol. Data connection may be down — analysis paused.
      </div>
    );
  }

  if (!mounted || !q.data || !analysis) {
    return (
      <div className="grid h-full gap-3 p-3 lg:grid-cols-[1fr_300px]">
        <Skeleton className="h-full min-h-96" />
        <Skeleton className="h-full" />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-auto p-3">
        <StockHero analysis={analysis} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TimeframeBar value={timeframe} onChange={(tf: Timeframe) => set({ timeframe: tf })} />
          <OverlayToggles overlays={overlays} onToggle={(k) => setOverlay(k, !overlays[k])} />
        </div>
        <CandleChart candles={candles} analysis={analysis} overlays={overlays} />
        <AnalysisTabs analysis={analysis} />
      </div>
      <div className="h-[480px] shrink-0 lg:h-auto lg:w-80">
        <SetupPanel analysis={analysis} />
      </div>
    </div>
  );
}
