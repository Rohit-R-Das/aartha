import { createFileRoute } from "@tanstack/react-router";
import { WatchlistPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/watchlist")({ component: WatchlistPage });
