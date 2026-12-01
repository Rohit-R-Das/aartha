import { createFileRoute } from "@tanstack/react-router";
import { ModelsPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/models")({ component: ModelsPage });
