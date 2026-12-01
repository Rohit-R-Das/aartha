"use client";

import { Link, useRouterState } from "@tanstack/react-router";
import { NAV } from "./nav";
import { cn } from "@/lib/utils";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="flex h-full flex-col gap-0.5 overflow-y-auto p-3">
      {NAV.map((item) => {
        const active =
          item.to === "/"
            ? path === "/"
            : item.to.startsWith("/analyse")
              ? path.startsWith("/analyse")
              : path === item.to || path.startsWith(`${item.to}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.to + item.label}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              "flex min-h-10 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors",
              active ? "bg-elevated text-fg" : "text-muted hover:bg-elevated/60 hover:text-fg",
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
      <p className="mt-auto px-2 pt-4 text-micro leading-relaxed text-subtle">
        Delayed NSE tape. Not investment advice. Theoretical leverage only.
      </p>
    </nav>
  );
}
