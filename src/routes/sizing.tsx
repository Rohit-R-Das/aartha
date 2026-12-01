import { createFileRoute } from "@tanstack/react-router";
import { SizingPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/sizing")({ component: SizingPage });
