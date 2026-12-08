/** Shapes shared by the API and the page. All amounts are display-precision numbers. */

export interface Reserve {
  /** On-chain symbol. */
  symbol: string;
  priceUsd: number;
  /** Fractions: 0.75 = 75%. */
  ltv: number;
  liquidationThreshold: number;
  /** Extra collateral a liquidator takes, as a fraction: 0.05 = 5%. */
  liquidationBonus: number;
  collateralEnabled: boolean;
  borrowingEnabled: boolean;
  /** 0 when the asset isn't in an E-Mode category. */
  eModeId: number;
  /** Yearly rates as fractions: what supplying earns and what borrowing costs. */
  supplyApr: number;
  borrowApr: number;
}

export interface EModeCategory {
  id: number;
  label: string;
  ltv: number;
  liquidationThreshold: number;
  liquidationBonus: number;
}

export interface Market {
  id: string;
  name: string;
  kind: "main" | "isolated";
  reserves: Reserve[];
  eModes: EModeCategory[];
}

export interface Holding {
  symbol: string;
  amount: number;
}

export interface Supply extends Holding {
  /** Whether it's switched on as collateral. Supplies that aren't can't be seized. */
  collateral: boolean;
}

export interface UserMarket {
  marketId: string;
  /** 0 when E-Mode is off. */
  eModeId: number;
  supplies: Supply[];
  borrows: Holding[];
  /** As the Pool reports it. Null when there's no debt. */
  healthFactor: number | null;
}

export interface MarketsResponse {
  mode: "live" | "mock";
  markets: Market[];
}

export interface PositionsResponse {
  mode: "live" | "mock";
  positions: UserMarket[];
  /** Market ids that couldn't be read. */
  failedMarkets: string[];
}
