"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { useSettings } from "@/lib/store/settings";
import { inr, num } from "@/lib/aartha/format";

export function MarginCalculator({
  price: seedPrice,
  entry: seedEntry,
  target: seedT,
  stop: seedSl,
}: {
  price?: number;
  entry?: number;
  target?: number;
  stop?: number;
}) {
  const settings = useSettings();
  const [capital, setCapital] = useState(settings.capital);
  const [price, setPrice] = useState(seedPrice ?? 29);
  const [entry, setEntry] = useState(seedEntry ?? seedPrice ?? 29);
  const [target, setTarget] = useState(seedT ?? (seedPrice ?? 29) + 5);
  const [stop, setStop] = useState(seedSl ?? (seedPrice ?? 29) - 1.5);
  const [lev, setLev] = useState(settings.preferredLeverage);
  const [qtyOverride, setQtyOverride] = useState<number | "">("");
  const [move, setMove] = useState(0);

  const calc = useMemo(() => {
    const buying = capital * lev;
    const maxQty = Math.floor(buying / Math.max(price, 0.01));
    const riskShare = Math.abs(entry - stop);
    const recQty =
      riskShare > 0 ? Math.floor((capital * (settings.maxRiskPct / 100)) / riskShare) : 0;
    const qty = qtyOverride === "" ? recQty : qtyOverride;
    const pos = qty * price;
    const unused = buying - pos;
    const reward = Math.abs(target - entry);
    const grossT1 = (target - entry) * qty;
    const grossSl = (stop - entry) * qty;
    return { buying, maxQty, recQty, qty, pos, unused, reward, riskShare, grossT1, grossSl };
  }, [capital, lev, price, entry, target, stop, qtyOverride, settings.maxRiskPct]);

  const simQty = calc.maxQty;
  const simPnl = move * simQty;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <h2 className="text-sm font-medium">Inputs</h2>
        <Field label="Available capital (₹)" value={capital} onChange={setCapital} />
        <Field label="Stock price" value={price} onChange={setPrice} />
        <Field label="Entry" value={entry} onChange={setEntry} />
        <Field label="Target" value={target} onChange={setTarget} />
        <Field label="Stop loss" value={stop} onChange={setStop} />
        <div>
          <Label>Leverage</Label>
          <div className="mt-2 flex flex-wrap gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setLev(n)}
                className={`h-9 min-w-12 rounded-md px-3 text-sm ${lev === n ? "bg-accent text-accent-fg" : "bg-elevated text-muted"}`}
              >
                {n}×
              </button>
            ))}
          </div>
        </div>
        <Field
          label="Quantity override (optional)"
          value={qtyOverride === "" ? 0 : qtyOverride}
          onChange={(n) => setQtyOverride(n)}
        />
        <p className="text-2xs text-warn">
          THEORETICAL / ILLUSTRATIVE LEVERAGE. Verify actual available margin with {settings.broker} before placing an
          order. Broker margin differs by stock, product and policy.
        </p>
      </div>
      <div className="space-y-3">
        <div className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium">Buying power</h2>
          <p className="mt-2 font-mono text-2xl tabular">{inr(calc.buying, 0)}</p>
          <p className="text-xs text-muted">
            Capital {inr(capital, 0)} × {lev}×
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <KV k="Max theoretical qty" v={String(calc.maxQty)} />
            <KV k="Recommended qty" v={String(calc.recQty)} />
            <KV k="Position value" v={inr(calc.pos, 0)} />
            <KV k="Unused buying power" v={inr(Math.max(0, calc.unused), 0)} />
            <KV k="Risk / share" v={inr(calc.riskShare)} />
            <KV k="Reward / share" v={inr(calc.reward)} />
            <KV k="Gross P&L at T1" v={inr(calc.grossT1)} />
            <KV k="Gross P&L at SL" v={inr(calc.grossSl)} />
          </div>
          <p className="mt-3 text-2xs text-muted">
            Leverage determines buying capacity. Stop-loss risk determines sensible position size. Net P&L is not
            estimated — brokerage and taxes are not assumed.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium">Leverage comparison</h2>
          <table className="mt-2 w-full text-left text-sm">
            <thead className="text-micro tracking-wide text-subtle uppercase">
              <tr>
                <th className="py-1">Leverage</th>
                <th>Buying power</th>
                <th>Max shares</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular">
              {[1, 2, 3, 4, 5].map((n) => (
                <tr key={n} className={n === lev ? "text-accent" : "text-fg"}>
                  <td className="py-1">{n}×</td>
                  <td>{inr(capital * n, 0)}</td>
                  <td>{Math.floor((capital * n) / Math.max(price, 0.01))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium">Leverage risk simulator</h2>
          <p className="text-xs text-muted">Price movement on max theoretical quantity ({simQty} shares)</p>
          <Slider min={-5} max={5} step={0.1} value={[move]} onValueChange={(v) => setMove(v[0] ?? 0)} />
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            <KV k="Move" v={`${move >= 0 ? "+" : ""}₹${num(move)}`} />
            <KV k="P&L / share" v={inr(move)} />
            <KV k="Total P&L" v={inr(simPnl)} />
            <KV k="Capital impact" v={`${((simPnl / capital) * 100).toFixed(1)}%`} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <Input
        className="mt-1"
        type="number"
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="text-micro text-subtle uppercase">{k}</div>
      <div className="font-mono tabular">{v}</div>
    </div>
  );
}
