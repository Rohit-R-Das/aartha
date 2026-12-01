import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { JournalEntry } from "@/lib/aartha/types";

interface JournalState {
  entries: JournalEntry[];
  add: (e: Omit<JournalEntry, "id" | "openedAt" | "result">) => void;
  close: (id: string, exit: number, result: JournalEntry["result"]) => void;
  remove: (id: string) => void;
}

export const useJournal = create<JournalState>()(
  persist(
    (set) => ({
      entries: [],
      add: (e) =>
        set((s) => ({
          entries: [
            {
              ...e,
              id: crypto.randomUUID(),
              openedAt: Date.now(),
              result: "open",
            },
            ...s.entries,
          ],
        })),
      close: (id, exit, result) =>
        set((s) => ({
          entries: s.entries.map((x) =>
            x.id === id ? { ...x, exit, result, closedAt: Date.now() } : x,
          ),
        })),
      remove: (id) => set((s) => ({ entries: s.entries.filter((x) => x.id !== id) })),
    }),
    { name: "aartha-journal" },
  ),
);
