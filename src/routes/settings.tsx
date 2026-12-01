import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/settings")({ component: SettingsPage });
