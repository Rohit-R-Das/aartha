import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_SETTINGS, type UserSettings } from "@/lib/aartha/types";

interface SettingsState extends UserSettings {
  set: (p: Partial<UserSettings>) => void;
  setOverlay: (k: keyof UserSettings["overlays"], v: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (p) => set(p),
      setOverlay: (k, v) =>
        set((s) => ({
          overlays: { ...s.overlays, [k]: v },
        })),
    }),
    { name: "aartha-settings" },
  ),
);
