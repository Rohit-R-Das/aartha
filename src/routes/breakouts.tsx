import { createFileRoute } from "@tanstack/react-router";
import { BreakoutsPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/breakouts")({ component: BreakoutsPage });
