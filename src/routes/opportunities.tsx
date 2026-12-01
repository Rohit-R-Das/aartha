import { createFileRoute } from "@tanstack/react-router";
import { OpportunitiesPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/opportunities")({ component: OpportunitiesPage });
