/**
 * Assets whose prices move together. Borrowing one against another from the same family
 * (stablecoins against stablecoins, MON against MON staking tokens) makes a price-driven
 * liquidation unlikely: a market swing moves both sides at once.
 */
import type { Position } from "@/lib/engine/liquidation";

export type Family = "stable" | "mon" | "btc" | "eth";

const NAMES: Record<Family, string> = {
  stable: "dollar stablecoins",
  mon: "MON and MON staking tokens",
  btc: "Bitcoin tokens",
  eth: "Ether",
};

export function familyOf(symbol: string): Family | null {
  const s = symbol.toUpperCase();
  if (/^(USDC|USDT0|AUSD|EARNAUSD|SYZUSD)$/.test(s) || s.startsWith("PT-AUSD")) return "stable";
  if (/^(WMON|MON|SMON|SHMON|GMON|HMON)$/.test(s) || s.startsWith("PT-SHMON")) return "mon";
  if (/^(WBTC|CBBTC)$/.test(s)) return "btc";
  if (s === "WETH") return "eth";
  return null;
}

export const familyName = (f: Family) => NAMES[f];

/** The shared family when every collateral and every loan in the position belongs to one. */
export function sharedFamily(p: Position): Family | null {
  const lines = [...p.collateral, ...p.debt].filter((l) => l.amount > 0);
  if (!p.collateral.length || !p.debt.length) return null;
  const fams = new Set(lines.map((l) => familyOf(l.symbol)));
  if (fams.size !== 1) return null;
  const [only] = fams;
  return only ?? null;
}
