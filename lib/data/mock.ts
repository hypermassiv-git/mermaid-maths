/**
 * Sample data for DATA_MODE=mock. Risk parameters are a snapshot of the live markets (Nov 2026).
 * Address conventions: ending in 0000 has no positions; ending in dead has one market fail to load.
 */
import type { Market, Reserve, UserMarket } from "./types";

// Sample yearly rates: stablecoins earn 4% and cost 6.5%, MON earns 1% and costs 4%, others earn 1% and cost 3%.
const RATES: Record<string, [number, number]> = {
  USDC: [0.04, 0.065], USDT0: [0.04, 0.065], AUSD: [0.045, 0.07], earnAUSD: [0.01, 0.03],
  WMON: [0.01, 0.04], sMON: [0.002, 0.03], shMON: [0.002, 0.03], gMON: [0.002, 0.03], hMON: [0.002, 0.03],
};

const r = (symbol: string, priceUsd: number, lt: number, bonus: number, eModeId = 0, ltv = lt - 0.05, borrowable = true): Reserve => ({
  supplyApr: RATES[symbol]?.[0] ?? (lt > 0 && !borrowable ? 0 : 0.01),
  borrowApr: RATES[symbol]?.[1] ?? 0.03,
  symbol,
  priceUsd,
  ltv: lt > 0 ? ltv : 0,
  liquidationThreshold: lt,
  liquidationBonus: bonus,
  collateralEnabled: lt > 0,
  borrowingEnabled: borrowable,
  eModeId,
});

export const MOCK_MARKETS: Market[] = [
  {
    id: "main",
    name: "Main pool",
    kind: "main",
    reserves: [
      r("USDC", 0.9998, 0.9, 0.05, 2),
      r("WMON", 0.0164, 0.75, 0.15, 1),
      r("USDT0", 0.9991, 0.9, 0.05, 2),
      r("WBTC", 69246, 0.75, 0.1),
      r("WETH", 1956.17, 0.75, 0.1),
      r("sMON", 0.0185, 0.6, 0.15, 1),
      r("shMON", 0.0271, 0.7, 0.15, 1),
      r("AUSD", 0.9996, 0.9, 0.05, 2),
      r("gMON", 0.0182, 0.6, 0.15, 1),
      r("earnAUSD", 1.0521, 0.9, 0.05),
      r("cbBTC", 69252, 0.75, 0.1),
      r("XAUt0", 3893.82, 0.55, 0.2),
      r("hMON", 0.0164, 0.7, 0.15, 1),
    ],
    eModes: [
      { id: 2, label: "Stablecoins", ltv: 0.93, liquidationThreshold: 0.94, liquidationBonus: 0.04 },
      { id: 1, label: "Liquid Staking Tokens", ltv: 0.88, liquidationThreshold: 0.9, liquidationBonus: 0.05 },
    ],
  },
  {
    id: "pt-ausd",
    name: "PT-AUSD market",
    kind: "isolated",
    reserves: [r("AUSD", 0.9996, 0, 0), r("PT-AUSD-8OCT2026", 0.9996, 0.935, 0.025, 0, 0.915, false), r("PT-AUSD-17DEC2026", 0.9923, 0.96, 0.015, 0, 0.95, false)],
    eModes: [],
  },
  {
    id: "pt-shmon",
    name: "PT-shMON market",
    kind: "isolated",
    reserves: [r("WMON", 0.0164, 0, 0), r("PT-shMON-18MAR2027", 0.0155, 0.94, 0.05, 0, 0.93, false)],
    eModes: [],
  },
  {
    id: "syzusd",
    name: "syzUSD market",
    kind: "isolated",
    reserves: [r("syzUSD", 1.0952, 0.75, 0.1, 0, 0.7, false), r("USDC", 0.9998, 0, 0), r("USDT0", 0.9991, 0, 0), r("AUSD", 0.9996, 0, 0)],
    eModes: [],
  },
];

const SAMPLE: UserMarket[] = [
  {
    marketId: "main",
    eModeId: 0,
    supplies: [
      { symbol: "WMON", amount: 180_000, collateral: true },
      { symbol: "USDC", amount: 400, collateral: true },
    ],
    borrows: [{ symbol: "AUSD", amount: 1_900 }],
    healthFactor: null,
  },
  {
    marketId: "pt-ausd",
    eModeId: 0,
    supplies: [{ symbol: "PT-AUSD-17DEC2026", amount: 12_000, collateral: true }],
    borrows: [{ symbol: "AUSD", amount: 11_100 }],
    healthFactor: null,
  },
];

export function mockPositions(address: string): { positions: UserMarket[]; failedMarkets: string[] } {
  const a = address.toLowerCase();
  if (a.endsWith("0000")) return { positions: [], failedMarkets: [] };
  if (a.endsWith("dead")) return { positions: SAMPLE.slice(0, 1), failedMarkets: ["pt-ausd"] };
  return { positions: SAMPLE, failedMarkets: [] };
}
