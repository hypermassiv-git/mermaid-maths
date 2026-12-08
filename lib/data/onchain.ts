/**
 * Live reads from Neverland's Aave V3.0 contracts on Monad. Read-only: plain eth_calls through
 * Multicall3, no signing and nothing that needs a wallet.
 */
import "server-only";
import { type Address, createPublicClient, fallback, formatUnits, http, type PublicClient, webSocket } from "viem";
import { monad } from "viem/chains";
import { getRpcUrl, type MarketConfig, MARKETS } from "@/config/chain";
import { addressesProviderAbi, dataProviderAbi, erc20Abi, oracleAbi, poolAbi } from "./abis";
import type { EModeCategory, Market, Reserve, Supply, Holding, UserMarket } from "./types";

let client: PublicClient | null = null;

function getClient(): PublicClient {
  if (client) return client;
  const url = getRpcUrl();
  const transports = [];
  if (url) transports.push(url.startsWith("ws") ? webSocket(url, { timeout: 10_000 }) : http(url, { timeout: 10_000 }));
  // Monad's public RPC answers bursts with HTTP 429, so back off and retry patiently.
  transports.push(http(undefined, { timeout: 10_000, retryCount: 6, retryDelay: 700 }));
  client = createPublicClient({ chain: monad, transport: fallback(transports) }) as PublicClient;
  return client;
}

/** What a market read keeps for the per-user reads that follow. */
export interface MarketInternal {
  market: Market;
  pool: Address;
  dataProvider: Address;
  assets: { address: Address; decimals: number; symbol: string }[];
}

const bps = (x: bigint | number) => Number(x) / 1e4;
/** Aave stores the bonus as 10500 for 5%. Zero means the asset isn't collateral. */
const bonus = (x: bigint | number) => (Number(x) > 1e4 ? (Number(x) - 1e4) / 1e4 : 0);

export async function readMarket(cfg: MarketConfig): Promise<MarketInternal> {
  const c = getClient();
  const provider = cfg.poolAddressesProvider;
  const [pool, oracle, dataProvider] = await c.multicall({
    allowFailure: false,
    contracts: [
      { address: provider, abi: addressesProviderAbi, functionName: "getPool" },
      { address: provider, abi: addressesProviderAbi, functionName: "getPriceOracle" },
      { address: provider, abi: addressesProviderAbi, functionName: "getPoolDataProvider" },
    ],
  });
  const assets = await c.readContract({ address: pool, abi: poolAbi, functionName: "getReservesList" });

  const [prices, baseUnit] = await c.multicall({
    allowFailure: false,
    contracts: [
      { address: oracle, abi: oracleAbi, functionName: "getAssetsPrices", args: [assets] },
      { address: oracle, abi: oracleAbi, functionName: "BASE_CURRENCY_UNIT" },
    ],
  });

  const perAsset = await c.multicall({
    allowFailure: false,
    contracts: assets.flatMap((a) => [
      { address: a, abi: erc20Abi, functionName: "symbol" } as const,
      { address: dataProvider, abi: dataProviderAbi, functionName: "getReserveConfigurationData", args: [a] } as const,
      { address: dataProvider, abi: dataProviderAbi, functionName: "getReserveEModeCategory", args: [a] } as const,
      { address: dataProvider, abi: dataProviderAbi, functionName: "getReserveData", args: [a] } as const,
    ]),
  });

  const internals: MarketInternal["assets"] = [];
  const reserves: Reserve[] = assets.map((address, i) => {
    const symbol = perAsset[i * 4] as string;
    const conf = perAsset[i * 4 + 1] as readonly [bigint, bigint, bigint, bigint, bigint, boolean, boolean, boolean, boolean, boolean];
    const emode = perAsset[i * 4 + 2] as bigint;
    const data = perAsset[i * 4 + 3] as readonly bigint[];
    internals.push({ address, decimals: Number(conf[0]), symbol });
    return {
      symbol,
      priceUsd: Number(prices[i]) / Number(baseUnit),
      ltv: bps(conf[1]),
      liquidationThreshold: bps(conf[2]),
      liquidationBonus: bonus(conf[3]),
      collateralEnabled: conf[5] && conf[2] > 0n,
      borrowingEnabled: conf[6],
      eModeId: Number(emode),
      // Rates are stored in ray (1e27) as yearly rates.
      supplyApr: Number(data[5]) / 1e27,
      borrowApr: Number(data[6]) / 1e27,
    };
  });

  const ids = [...new Set(reserves.map((r) => r.eModeId).filter((id) => id > 0))];
  const eModes: EModeCategory[] = [];
  if (ids.length) {
    const res = await c.multicall({
      contracts: ids.map((id) => ({ address: pool, abi: poolAbi, functionName: "getEModeCategoryData", args: [id] }) as const),
    });
    res.forEach((r, i) => {
      if (r.status !== "success" || r.result.liquidationThreshold === 0) return;
      eModes.push({
        id: ids[i],
        label: r.result.label,
        ltv: bps(r.result.ltv),
        liquidationThreshold: bps(r.result.liquidationThreshold),
        liquidationBonus: bonus(r.result.liquidationBonus),
      });
    });
  }

  return {
    market: { id: cfg.id, name: cfg.name, kind: cfg.kind, reserves, eModes },
    pool,
    dataProvider,
    assets: internals,
  };
}

export async function readAllMarkets(): Promise<MarketInternal[]> {
  // One market at a time: slower, but it keeps a public RPC from turning us away.
  const out: MarketInternal[] = [];
  for (const m of MARKETS) out.push(await readMarket(m));
  return out;
}

/** One user's position in one market. Null when they have nothing there. */
export async function readUserMarket(m: MarketInternal, user: Address): Promise<UserMarket | null> {
  const c = getClient();
  // Both batches go out together; viem's fallback transport retries on the public RPC.
  const [[account, eMode], reserves] = await Promise.all([
    c.multicall({
      allowFailure: false,
      contracts: [
        { address: m.pool, abi: poolAbi, functionName: "getUserAccountData", args: [user] },
        { address: m.pool, abi: poolAbi, functionName: "getUserEMode", args: [user] },
      ],
    }),
    c.multicall({
      allowFailure: false,
      contracts: m.assets.map(
        (a) => ({ address: m.dataProvider, abi: dataProviderAbi, functionName: "getUserReserveData", args: [a.address, user] }) as const,
      ),
    }),
  ]);
  const eModeId = Number(eMode);
  const supplies: Supply[] = [];
  const borrows: Holding[] = [];
  m.assets.forEach((a, i) => {
    const d = reserves[i];
    const supplied = Number(formatUnits(d[0], a.decimals));
    const owed = Number(formatUnits(d[1] + d[2], a.decimals));
    if (supplied > 0) supplies.push({ symbol: a.symbol, amount: supplied, collateral: d[8] });
    if (owed > 0) borrows.push({ symbol: a.symbol, amount: owed });
  });
  if (!supplies.length && !borrows.length) return null;
  const totalDebt = account[1];
  return {
    marketId: m.market.id,
    eModeId,
    supplies,
    borrows,
    healthFactor: totalDebt > 0n ? Number(formatUnits(account[5], 18)) : null,
  };
}
