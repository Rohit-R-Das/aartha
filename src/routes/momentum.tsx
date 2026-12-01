import { createFileRoute } from "@tanstack/react-router";
import { MomentumPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/momentum")({ component: MomentumPage });
