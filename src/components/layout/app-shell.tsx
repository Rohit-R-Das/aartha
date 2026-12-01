"use client";

import { useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Header } from "./header";
import { Sidebar } from "./sidebar";
import { CommandSearch } from "./command-search";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const workspace = path.startsWith("/analyse");

  return (
    <div className="flex h-dvh flex-col bg-bg text-fg">
      <Header onMenu={() => setMenu(true)} onSearch={() => setSearch(true)} />
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-52 shrink-0 border-r border-border bg-surface lg:block">
          <Sidebar />
        </aside>
        <Sheet open={menu} onOpenChange={setMenu}>
          <SheetContent side="left" className="p-0">
            <Sidebar onNavigate={() => setMenu(false)} />
          </SheetContent>
        </Sheet>
        <main className={cn("min-w-0 flex-1", workspace ? "overflow-hidden" : "overflow-auto")}>
          {children}
        </main>
      </div>
      <CommandSearch open={search} onOpenChange={setSearch} />
    </div>
  );
}
