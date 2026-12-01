import { createFileRoute } from "@tanstack/react-router";
import { LowPricePage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/low-price")({ component: LowPricePage });
