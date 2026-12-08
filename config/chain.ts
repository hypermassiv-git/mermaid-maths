/**
 * Neverland's lending markets on Monad. Each is an Aave V3.0 PoolAddressesProvider; the Pool,
 * oracle and data provider are read from it at runtime. Verified on-chain (each answers getPool()).
 */
import type { Address } from "viem";

export interface MarketConfig {
  id: string;
  /** Plain-English name shown to users. */
  name: string;
  kind: "main" | "isolated";
  poolAddressesProvider: Address;
}

export const CHAIN_ID = 143; // Monad mainnet

export const MARKETS: MarketConfig[] = [
  { id: "main", name: "Main pool", kind: "main", poolAddressesProvider: "0x49D75170F55C964dfdd6726c74fdEDEe75553A0f" },
  { id: "pt-ausd", name: "PT-AUSD market", kind: "isolated", poolAddressesProvider: "0xb80397A931FcFdA3aC999a3a5639C328Dc72A58F" },
  { id: "pt-shmon", name: "PT-shMON market", kind: "isolated", poolAddressesProvider: "0x300fA05F6fc9503EAbaAcB1dec7C35D65229f86f" },
  // "Neverland Isolated Yuzu" on-chain.
  { id: "syzusd", name: "syzUSD market", kind: "isolated", poolAddressesProvider: "0xd5B80eCA4a3f67c2F8919927907e5f0B64f1f5D3" },
];

export function getRpcUrl(): string | undefined {
  return process.env.MONAD_RPC_URL || undefined;
}
