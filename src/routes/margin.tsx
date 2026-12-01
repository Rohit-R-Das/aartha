import { createFileRoute } from "@tanstack/react-router";
import { MarginPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/margin")({ component: MarginPage });
