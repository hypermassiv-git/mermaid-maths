/**
 * An editable position: what the page holds while someone tweaks amounts. Amounts stay as typed
 * strings so a half-typed "12." doesn't jump around.
 */
import { roundNice } from "@/lib/format";
import type { Market, Reserve, UserMarket } from "@/lib/data/types";

export interface DraftRow {
  id: string;
  symbol: string;
  amount: string;
}

export interface Draft {
  key: string;
  marketId: string;
  eModeId: number;
  collateral: DraftRow[];
  borrows: DraftRow[];
  /** Supplies that aren't collateral: shown for context, never seized. */
  idle: { symbol: string; amount: number }[];
  source: "wallet" | "manual";
  /** The Pool's own reading, for wallet drafts. */
  chainHealthFactor: number | null;
  /** True once someone has changed a wallet draft's numbers. */
  edited?: boolean;
}

let seq = 0;
const rowId = () => `r${++seq}`;

/** Numbers go into the boxes without exponent notation or a wall of decimals. */
export function amountString(x: number): string {
  if (!Number.isFinite(x) || x <= 0) return "";
  const digits = x >= 1000 ? 2 : x >= 1 ? 4 : 8;
  return String(Number(x.toFixed(digits)));
}

export function parseAmount(s: string): number {
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export const collateralOptions = (m: Market) => m.reserves.filter((r) => r.collateralEnabled && r.liquidationThreshold >= 0.01);
export const borrowOptions = (m: Market) => m.reserves.filter((r) => r.borrowingEnabled);

export function fromWallet(u: UserMarket, m: Market): Draft {
  // Leftover dust under a cent only clutters the list; it can't change the answer.
  const worth = (h: { symbol: string; amount: number }) =>
    h.amount * (m.reserves.find((r) => r.symbol === h.symbol)?.priceUsd ?? 0) >= 0.01;
  return {
    key: `wallet-${u.marketId}`,
    marketId: u.marketId,
    eModeId: u.eModeId,
    collateral: u.supplies
      .filter((s) => s.collateral && worth(s))
      .map((s) => ({ id: rowId(), symbol: s.symbol, amount: amountString(s.amount) })),
    borrows: u.borrows.filter(worth).map((b) => ({ id: rowId(), symbol: b.symbol, amount: amountString(b.amount) })),
    idle: u.supplies.filter((s) => !s.collateral && worth(s)).map((s) => ({ symbol: s.symbol, amount: s.amount })),
    source: "wallet",
    chainHealthFactor: u.healthFactor,
  };
}

/** Example numbers that start somewhere sensible: about $1,000 of collateral at a health factor near 1.3. */
export function exampleDraft(m: Market): Draft {
  const coll = pickExampleCollateral(m);
  const debt = coll ? pickExampleDebt(m, coll) : undefined;
  const collUsd = 1_000;
  const debtUsd = coll ? (collUsd * coll.liquidationThreshold) / 1.3 : 0;
  return {
    key: `manual-${m.id}-${++seq}`,
    marketId: m.id,
    eModeId: 0,
    collateral: coll ? [{ id: rowId(), symbol: coll.symbol, amount: String(roundNice(collUsd / coll.priceUsd)) }] : [],
    borrows: debt ? [{ id: rowId(), symbol: debt.symbol, amount: String(roundNice(debtUsd / debt.priceUsd)) }] : [],
    idle: [],
    source: "manual",
    chainHealthFactor: null,
  };
}

function pickExampleCollateral(m: Market): Reserve | undefined {
  const opts = collateralOptions(m);
  // The main pool's most common case is MON-family collateral against a stablecoin loan.
  return opts.find((r) => r.symbol === "WMON") ?? [...opts].sort((a, b) => b.liquidationThreshold - a.liquidationThreshold)[0];
}

function pickExampleDebt(m: Market, coll: Reserve): Reserve | undefined {
  const opts = borrowOptions(m).filter((r) => r.symbol !== coll.symbol);
  return opts.find((r) => /^(USDC|AUSD|USDT0)$/.test(r.symbol)) ?? opts[0];
}

export function newRow(symbol: string): DraftRow {
  return { id: rowId(), symbol, amount: "" };
}

/** Draft to the shape the engine's converter takes. */
export function draftToUserMarket(d: Draft): UserMarket {
  return {
    marketId: d.marketId,
    eModeId: d.eModeId,
    supplies: d.collateral.map((r) => ({ symbol: r.symbol, amount: parseAmount(r.amount), collateral: true })),
    borrows: d.borrows.map((r) => ({ symbol: r.symbol, amount: parseAmount(r.amount) })),
    healthFactor: null,
  };
}
