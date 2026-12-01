import { createFileRoute } from "@tanstack/react-router";
import { MarketPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/market")({ component: MarketPage });
