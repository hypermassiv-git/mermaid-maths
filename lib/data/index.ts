/** Picks mock or live data and caches live reads. Server-only. */
import "server-only";
import type { Address } from "viem";
import { getDataMode } from "@/config/mode";
import { userMarketToPosition } from "@/lib/position";
import { healthFactor } from "@/lib/engine/liquidation";
import { mockPositions, MOCK_MARKETS } from "./mock";
import type { MarketInternal } from "./onchain";
import type { MarketsResponse, PositionsResponse, UserMarket } from "./types";

const MARKETS_TTL = 60_000;
const POSITIONS_TTL = 30_000;
const MAX_ENTRIES = 1_500;

let marketsCache: { at: number; value: MarketInternal[] } | null = null;
let marketsInFlight: Promise<MarketInternal[]> | null = null;

async function liveMarkets(): Promise<MarketInternal[]> {
  if (marketsCache && Date.now() - marketsCache.at < MARKETS_TTL) return marketsCache.value;
  if (!marketsInFlight) {
    marketsInFlight = (async () => {
      const { readAllMarkets } = await import("./onchain");
      try {
        const value = await readAllMarkets();
        marketsCache = { at: Date.now(), value };
        return value;
      } catch (e) {
        // Serve the last good read rather than nothing.
        if (marketsCache) return marketsCache.value;
        throw e;
      } finally {
        marketsInFlight = null;
      }
    })();
  }
  return marketsInFlight;
}

export async function getMarkets(): Promise<MarketsResponse> {
  if (getDataMode() === "mock") return { mode: "mock", markets: MOCK_MARKETS };
  return { mode: "live", markets: (await liveMarkets()).map((m) => m.market) };
}

const positionsCache = new Map<string, { at: number; value: PositionsResponse }>();
const positionsInFlight = new Map<string, Promise<PositionsResponse>>();

function remember(key: string, value: PositionsResponse) {
  if (positionsCache.size >= MAX_ENTRIES) positionsCache.delete(positionsCache.keys().next().value!);
  positionsCache.set(key, { at: Date.now(), value });
}

/** Mock positions get their health factor filled in from the sample prices, like the chain would. */
function withMockHf(u: UserMarket): UserMarket {
  const market = MOCK_MARKETS.find((m) => m.id === u.marketId)!;
  const hf = healthFactor(userMarketToPosition(u, market));
  return { ...u, healthFactor: Number.isFinite(hf) ? hf : null };
}

export async function getPositions(address: Address): Promise<PositionsResponse> {
  if (getDataMode() === "mock") {
    await new Promise((r) => setTimeout(r, 700));
    const { positions, failedMarkets } = mockPositions(address);
    return { mode: "mock", positions: positions.map(withMockHf), failedMarkets };
  }

  const key = address.toLowerCase();
  const hit = positionsCache.get(key);
  if (hit && Date.now() - hit.at < POSITIONS_TTL) return hit.value;
  const pending = positionsInFlight.get(key);
  if (pending) return pending;

  const run = (async () => {
    const markets = await liveMarkets();
    const { readUserMarket } = await import("./onchain");
    // One market at a time, to stay under public RPC rate limits.
    const results: PromiseSettledResult<UserMarket | null>[] = [];
    for (const m of markets) {
      try {
        results.push({ status: "fulfilled", value: await readUserMarket(m, address) });
      } catch (reason) {
        results.push({ status: "rejected", reason });
      }
    }
    const positions: UserMarket[] = [];
    const failedMarkets: string[] = [];
    results.forEach((r, i) => {
      if (r.status === "fulfilled") {
        if (r.value) positions.push(r.value);
      } else {
        console.warn(`[positions] ${markets[i].market.id} failed`, r.reason);
        failedMarkets.push(markets[i].market.id);
      }
    });
    if (failedMarkets.length === markets.length) throw new Error("all markets failed");
    const value: PositionsResponse = { mode: "live", positions, failedMarkets };
    // Partial reads aren't cached, so the next try can fill the gap.
    if (!failedMarkets.length) remember(key, value);
    return value;
  })().finally(() => positionsInFlight.delete(key));
  positionsInFlight.set(key, run);
  return run;
}
