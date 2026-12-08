"use client";

import { TokenIcon } from "@/components/TokenIcon";
import { CloseIcon } from "@/components/visuals";
import type { Market } from "@/lib/data/types";
import { borrowOptions, collateralOptions, type Draft, type DraftRow, exampleDraft, newRow, parseAmount } from "@/lib/draft";
import { money, pctTidy, tokenAmount } from "@/lib/format";
import { findEMode } from "@/lib/position";

/** Change the amounts behind the walkthrough: collateral, loans, E-Mode and (for examples) the market. */
export function PositionEditor({
  draft,
  market,
  markets,
  onChange,
}: {
  draft: Draft;
  market: Market;
  markets: Market[];
  onChange: (d: Draft) => void;
}) {
  const prices = Object.fromEntries(market.reserves.map((r) => [r.symbol, r.priceUsd]));
  const eMode = findEMode(market, draft.eModeId);
  const bonusOf = (s: string) => {
    const r = market.reserves.find((x) => x.symbol === s);
    return r ? (eMode && r.eModeId === eMode.id ? eMode.liquidationBonus : r.liquidationBonus) : 0;
  };
  const setRows = (side: "collateral" | "borrows", rows: DraftRow[]) => onChange({ ...draft, [side]: rows });

  return (
    <div className="space-y-5">
      {draft.source === "manual" && (
        <label className="block">
          <span className="label">Market</span>
          <select
            value={draft.marketId}
            onChange={(e) => {
              const next = markets.find((m) => m.id === e.target.value);
              if (next) onChange({ ...exampleDraft(next), key: draft.key });
            }}
            className="mt-2 block w-full rounded-panel bg-black/25 px-3 py-2.5 text-sm ring-1 ring-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-strong"
          >
            {markets.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <RowGroup
          title="Collateral"
          addLabel="+ Add collateral"
          rows={draft.collateral}
          prices={prices}
          hint={(s) => `${pctTidy(bonusOf(s))} penalty`}
          options={collateralOptions(market).map((r) => r.symbol)}
          onRows={(rows) => setRows("collateral", rows)}
        />
        <RowGroup
          title="Borrowed"
          addLabel="+ Add a loan"
          rows={draft.borrows}
          prices={prices}
          options={borrowOptions(market).map((r) => r.symbol)}
          onRows={(rows) => setRows("borrows", rows)}
        />
      </div>
      {market.eModes.length > 0 && (
        <label className="block">
          <span className="label">E-Mode</span>
          <select
            value={draft.eModeId}
            onChange={(e) => onChange({ ...draft, eModeId: Number(e.target.value) })}
            className="mt-2 block w-full rounded-panel bg-black/25 px-3 py-2.5 text-sm ring-1 ring-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-strong"
          >
            <option value={0}>Off</option>
            {market.eModes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {draft.idle.length > 0 && (
        <p className="text-xs leading-relaxed text-ink-muted">
          Also supplied but not used as collateral, so it can&apos;t be taken:{" "}
          {draft.idle.map((s) => `${tokenAmount(s.amount)} ${s.symbol}`).join(", ")}.
        </p>
      )}
    </div>
  );
}

function RowGroup({
  title,
  addLabel,
  rows,
  prices,
  options,
  hint,
  onRows,
}: {
  title: string;
  addLabel: string;
  rows: DraftRow[];
  prices: Record<string, number>;
  options: string[];
  hint?: (symbol: string) => string;
  onRows: (rows: DraftRow[]) => void;
}) {
  const free = options.filter((s) => !rows.some((r) => r.symbol === s));
  return (
    <div>
      <p className="label">{title}</p>
      <ul className="mt-2 space-y-2">
        {rows.map((row) => {
          const usdValue = parseAmount(row.amount) * (prices[row.symbol] ?? 0);
          return (
            <li
              key={row.id}
              className="flex items-center gap-2.5 rounded-panel bg-black/20 py-2 pl-3 pr-1.5 ring-1 ring-white/10 focus-within:ring-2 focus-within:ring-violet-strong/70"
            >
              <TokenIcon symbol={row.symbol} size={24} />
              <div className="min-w-0 flex-1">
                <label className="block">
                  <span className="sr-only">{`${row.symbol} amount`}</span>
                  <input
                    inputMode="decimal"
                    autoComplete="off"
                    value={row.amount}
                    placeholder="0"
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^0-9.,]/g, "");
                      onRows(rows.map((r) => (r.id === row.id ? { ...r, amount: v } : r)));
                    }}
                    className="w-full min-w-0 bg-transparent text-base font-semibold tabular-nums outline-none placeholder:text-ink-muted"
                  />
                </label>
                <p className="truncate text-xs text-ink-muted">
                  {row.symbol}, {money(usdValue)}
                  {hint ? `, ${hint(row.symbol)}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRows(rows.filter((r) => r.id !== row.id))}
                aria-label={`Remove ${row.symbol}`}
                className="flex size-9 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/5 hover:text-ink"
              >
                <CloseIcon />
              </button>
            </li>
          );
        })}
      </ul>
      {free.length > 0 && (
        <label className="mt-2 block">
          <span className="sr-only">{addLabel}</span>
          <select
            value=""
            onChange={(e) => e.target.value && onRows([...rows, newRow(e.target.value)])}
            className="w-full cursor-pointer rounded-panel border border-dashed border-white/15 bg-transparent px-3 py-2 text-sm text-ink-secondary transition-colors hover:bg-white/[0.04] focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-strong"
          >
            <option value="">{addLabel}</option>
            {free.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
