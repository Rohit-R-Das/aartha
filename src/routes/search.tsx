import { createFileRoute } from "@tanstack/react-router";
import { SearchPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/search")({ component: SearchPage });
