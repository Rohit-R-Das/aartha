"use client";

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Command } from "cmdk";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { searchStocks } from "@/lib/aartha/universe";
import { Input } from "@/components/ui/input";

export function CommandSearch({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const results = useMemo(() => searchStocks(q, 14), [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0" title="Search stocks">
        <Command className="bg-transparent" shouldFilter={false}>
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="RELIANCE, TCS, SBIN, company name or BSE code"
            className="h-11 rounded-none border-0 border-b border-border bg-transparent"
          />
          <Command.List className="max-h-80 overflow-auto p-2">
            {results.map((s) => (
              <button
                key={s.symbol}
                type="button"
                className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left hover:bg-elevated"
                onClick={() => {
                  onOpenChange(false);
                  setQ("");
                  void navigate({ to: "/analyse/$symbol", params: { symbol: s.symbol } });
                }}
              >
                <span>
                  <span className="font-mono text-sm">{s.symbol}</span>
                  <span className="ml-2 text-xs text-muted">{s.name}</span>
                </span>
                <span className="text-micro text-subtle uppercase">{s.sector}</span>
              </button>
            ))}
            {!results.length ? (
              <div className="px-3 py-6 text-center text-sm text-muted">No matching NSE/BSE names.</div>
            ) : null}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

export function SearchField({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-9 w-full max-w-md items-center justify-between rounded-md border border-border bg-surface px-3 text-sm text-subtle hover:border-border-strong"
    >
      <span>Search NSE / BSE</span>
      <kbd className="hidden rounded-sm border border-border px-1.5 py-0.5 font-mono text-micro text-muted md:inline">
        ⌘K
      </kbd>
    </button>
  );
}
