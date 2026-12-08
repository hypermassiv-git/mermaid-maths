/** Turns what the user has (or typed in) into the engine's Position, with E-Mode applied. */
import type { Line, Position } from "@/lib/engine/liquidation";
import type { EModeCategory, Market, Reserve, UserMarket } from "@/lib/data/types";

/** In E-Mode, assets in the chosen category use the category's threshold and bonus. */
export function effectiveParams(r: Reserve, eMode: EModeCategory | undefined): { lt: number; bonus: number } {
  if (eMode && r.eModeId === eMode.id) return { lt: eMode.liquidationThreshold, bonus: eMode.liquidationBonus };
  return { lt: r.liquidationThreshold, bonus: r.liquidationBonus };
}

export function findEMode(market: Market, id: number): EModeCategory | undefined {
  return id > 0 ? market.eModes.find((e) => e.id === id) : undefined;
}

export function userMarketToPosition(u: UserMarket, market: Market, prices: Record<string, number> = {}): Position {
  const eMode = findEMode(market, u.eModeId);
  const reserve = (symbol: string) => market.reserves.find((r) => r.symbol === symbol);
  const price = (r: Reserve) => prices[r.symbol] ?? r.priceUsd;

  const collateral: Line[] = [];
  for (const s of u.supplies) {
    const r = reserve(s.symbol);
    // Supplies that aren't collateral can't be seized and don't count toward the health factor.
    if (!r || !s.collateral || !r.collateralEnabled || s.amount <= 0) continue;
    collateral.push({ symbol: r.symbol, amount: s.amount, price: price(r), rate: r.supplyApr, ...effectiveParams(r, eMode) });
  }
  const debt: Line[] = [];
  for (const b of u.borrows) {
    const r = reserve(b.symbol);
    if (!r || b.amount <= 0) continue;
    debt.push({ symbol: r.symbol, amount: b.amount, price: price(r), rate: r.borrowApr, lt: 0, bonus: 0 });
  }
  return { collateral, debt };
}
