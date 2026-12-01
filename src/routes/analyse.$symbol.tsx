import { createFileRoute } from "@tanstack/react-router";
import { AnalysePage } from "@/components/pages/analyse";

export const Route = createFileRoute("/analyse/$symbol")({
  ssr: false,
  component: AnalysePage,
});
