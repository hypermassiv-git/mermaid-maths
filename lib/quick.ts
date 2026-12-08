/** The landing page's one-line estimate: dollar amounts in, a full draft out. */
import type { Market } from "@/lib/data/types";
import { amountString, collateralOptions, type Draft } from "@/lib/draft";

export interface QuickInput {
  collateral: string;
  collateralUsd: number;
  borrowed: string;
  borrowedUsd: number;
}

let seq = 0;

/** A one-collateral, one-loan draft in `market`, from dollar amounts. Prices come from the market. */
export function quickDraft(market: Market, q: QuickInput, key = "quick"): Draft {
  const price = (s: string) => market.reserves.find((r) => r.symbol === s)?.priceUsd ?? 0;
  const tokens = (s: string, usd: number) => (price(s) > 0 && usd > 0 ? amountString(usd / price(s)) : "");
  return {
    key,
    marketId: market.id,
    eModeId: 0,
    collateral: q.collateralUsd > 0 ? [{ id: `${key}-c`, symbol: q.collateral, amount: tokens(q.collateral, q.collateralUsd) }] : [],
    borrows: q.borrowedUsd > 0 ? [{ id: `${key}-d`, symbol: q.borrowed, amount: tokens(q.borrowed, q.borrowedUsd) }] : [],
    idle: [],
    source: "manual",
    chainHealthFactor: null,
  };
}

/** A fresh copy with its own key, to hand to the full walkthrough. */
export const quickDraftCopy = (market: Market, q: QuickInput) => quickDraft(market, q, `manual-quick-${++seq}`);

/** Sensible starting values for the main pool. */
export function quickDefaults(market: Market): QuickInput {
  const coll = collateralOptions(market).find((r) => r.symbol === "WMON") ?? collateralOptions(market)[0];
  const debt = market.reserves.find((r) => r.borrowingEnabled && r.symbol === "USDC") ?? market.reserves.find((r) => r.borrowingEnabled);
  return { collateral: coll?.symbol ?? "", collateralUsd: 1000, borrowed: debt?.symbol ?? "", borrowedUsd: 500 };
}
