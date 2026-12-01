import { createFileRoute } from "@tanstack/react-router";
import { JournalPage } from "@/components/pages/simple-pages";

export const Route = createFileRoute("/journal")({ component: JournalPage });
