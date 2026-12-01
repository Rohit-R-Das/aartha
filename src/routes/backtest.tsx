import { createFileRoute } from "@tanstack/react-router";
import { BacktestPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/backtest")({ component: BacktestPage });
