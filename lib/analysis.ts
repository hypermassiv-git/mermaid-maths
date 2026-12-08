/** Everything the app says about one position (one market), worked out once. Pure. */
import {
  collateralUsd,
  debtUsd,
  grow,
  healthFactor,
  interestScenario,
  type InterestScenario,
  type Liquidation,
  type LiquidationPrice,
  likeliestLiquidation,
  allLiquidations,
  CLOSE_FACTOR,
  liquidationPrice,
  netWorthUsd,
  type Position,
  scenarioAt,
  withPrice,
} from "@/lib/engine/liquidation";
import { type Family, familyOf, sharedFamily } from "@/lib/families";

/* ---------- Market-wide drop: every non-stable price falls by the same share ---------- */

export const isStable = (symbol: string) => familyOf(symbol) === "stable";

/** Every non-stable price (collateral and loans) multiplied by 1 − drop. */
export function marketDrop(p: Position, drop: number): Position {
  const f = (l: Position["collateral"][number]) => (isStable(l.symbol) ? l : { ...l, price: l.price * (1 - drop) });
  return { collateral: p.collateral.map(f), debt: p.debt.map(f) };
}

/**
 * The market-wide drop (0 to 1) at which the health factor reaches 1. Both sides are linear in the
 * factor (1 − drop), so it solves A + a × f = B + b × f. Null when no drop below 100% can do it
 * (no volatile collateral, or volatile loans that fall just as fast).
 */
export function marketDropTrigger(p: Position): number | null {
  if (debtUsd(p) <= 0) return null;
  let A = 0;
  let a = 0;
  let B = 0;
  let b = 0;
  for (const l of p.collateral) (isStable(l.symbol) ? (A += l.amount * l.price * l.lt) : (a += l.amount * l.price * l.lt));
  for (const l of p.debt) (isStable(l.symbol) ? (B += l.amount * l.price) : (b += l.amount * l.price));
  if (a <= b + 1e-12) return null;
  const f = (B - A) / (a - b);
  const drop = 1 - f;
  if (!Number.isFinite(drop) || drop <= 0 || drop >= 1) return healthFactor(p) < 1 ? 0 : null;
  return drop;
}

/** The volatile symbols a market-wide drop would move, for labelling it. */
export function volatileSymbols(p: Position): string[] {
  return [...new Set([...p.collateral, ...p.debt].map((l) => l.symbol).filter((s) => !isStable(s)))];
}

/* ---------- Single-asset triggers ---------- */

/** Dollar assets (stablecoins and PTs) moving further than this from $1 aren't a realistic trigger. */
export const MAX_PEG_MOVE = 0.3;

export interface AssetTrigger {
  symbol: string;
  lp: LiquidationPrice;
}

/** Every single price that could tip this position over, with the likeliest one first. */
export function findTriggers(pos: Position): AssetTrigger[] {
  const symbols = [...new Set([...pos.collateral, ...pos.debt].map((l) => l.symbol))];
  const out = symbols.flatMap((symbol) => {
    const lp = liquidationPrice(pos, symbol);
    // A tiny loan that would need its price to more than double isn't a real risk. Nor is a dollar
    // asset (stablecoin or PT) moving more than MAX_PEG_MOVE away from $1.
    if (!lp || (lp.direction === "up" && lp.change > 1)) return [];
    if (isStable(symbol) && Math.abs(lp.change) > MAX_PEG_MOVE) return [];
    return [{ symbol, lp }];
  });
  const collUsd = (s: string) => pos.collateral.filter((l) => l.symbol === s).reduce((a, l) => a + l.amount * l.price, 0);
  // Volatile assets first: a stablecoin leaving its peg is the rarest way in.
  return out.sort((a, b) => {
    if (isStable(a.symbol) !== isStable(b.symbol)) return isStable(a.symbol) ? 1 : -1;
    if (a.lp.direction !== b.lp.direction) return a.lp.direction === "down" ? -1 : 1;
    return collUsd(b.symbol) - collUsd(a.symbol);
  });
}

/* ---------- Loops ---------- */

export interface LoopInfo {
  isLoop: boolean;
  /** Collateral ÷ own money. */
  leverage: number;
  /** Collateral minus loan. */
  ownMoney: number;
}

/**
 * A loop: the loan is the same kind of asset as the collateral, and it's 2x or more. The borrowed
 * money was used to buy more collateral, so it isn't sitting in the wallet.
 */
export function loopInfo(p: Position): LoopInfo {
  const coll = collateralUsd(p);
  const own = netWorthUsd(p);
  const leverage = own > 0 ? coll / own : Infinity;
  return { isLoop: !!sharedFamily(p) && debtUsd(p) > 0 && leverage >= 2, leverage, ownMoney: own };
}

/* ---------- The full picture ---------- */

export interface Ledger {
  before: { collateral: number; borrowed: number; loan: number; total: number };
  after: { collateral: number; borrowed: number; loan: number; total: number };
}

/**
 * Collateral, what was borrowed (still yours), and the loan owed, before and after one
 * liquidation. total = collateral + borrowed − loan, so the change in total is exactly the bonus.
 */
export function ledger(l: Liquidation): Ledger {
  const collBefore = collateralUsd(l.before);
  const loanBefore = debtUsd(l.before);
  const collAfter = collBefore - l.seizedUsd;
  const loanAfter = loanBefore - l.repaidUsd;
  return {
    before: { collateral: collBefore, borrowed: loanBefore, loan: loanBefore, total: collBefore },
    after: { collateral: collAfter, borrowed: loanBefore, loan: loanAfter, total: collAfter + loanBefore - loanAfter },
  };
}

/* ---------- Getting more room ---------- */

export interface RoomAdvice {
  target: number;
  repay: { symbol: string; tokens: number; usd: number } | null;
  add: { symbol: string; tokens: number; usd: number } | null;
}

/**
 * How much to repay of the biggest loan, or to add of the biggest collateral, to reach `target`.
 * Null when the health factor is already there.
 */
export function amountToReach(p: Position, target: number): RoomAdvice | null {
  const hf = healthFactor(p);
  if (!(hf < target)) return null;
  const wc = p.collateral.reduce((a, l) => a + l.amount * l.price * l.lt, 0);
  const d = debtUsd(p);
  const biggestDebt = [...p.debt].sort((x, y) => y.amount * y.price - x.amount * x.price)[0];
  const biggestColl = [...p.collateral].filter((l) => l.lt > 0).sort((x, y) => y.amount * y.price - x.amount * x.price)[0];
  const repayUsd = d - wc / target;
  const addUsd = biggestColl ? (target * d - wc) / biggestColl.lt : 0;
  return {
    target,
    repay:
      biggestDebt && repayUsd > 0 && repayUsd <= biggestDebt.amount * biggestDebt.price
        ? { symbol: biggestDebt.symbol, usd: repayUsd, tokens: repayUsd / biggestDebt.price }
        : null,
    add: biggestColl && addUsd > 0 ? { symbol: biggestColl.symbol, usd: addUsd, tokens: addUsd / biggestColl.price } : null,
  };
}

/* ---------- Putting it together ---------- */

export type Choice = { kind: "market" } | { kind: "asset"; symbol: string } | { kind: "interest" };

/**
 * Beyond this, interest isn't a realistic way in: rates, prices and the position itself will have
 * changed many times over. Projecting decades ahead produced nonsense ("your loan grows to $63,685").
 */
export const REALISTIC_YEARS = 5;

export interface Outcome {
  /**
   * What starts it. "hypothetical" means nothing realistic could: the liquidation is priced at
   * today's numbers, to still answer "how much would I lose if it ever happened?"
   */
  cause: "now" | "hypothetical" | Choice["kind"];
  typical: Liquidation;
  crash: Liquidation | null;
  /** Cheapest and most expensive pairings a liquidator could pick. */
  range: { min: number; max: number } | null;
  atTrigger: Position;
  /** Collateral minus loan at that moment: your own money. */
  yoursUsd: number;
  keptUsd: number;
}

export interface Analysis {
  hf: number;
  collateralUsd: number;
  debtUsd: number;
  family: Family | null;
  loop: LoopInfo;
  /** The market-wide drop that would start a liquidation (0 to 1). */
  drop: number | null;
  volatile: string[];
  assets: AssetTrigger[];
  /** Only when interest would get there within REALISTIC_YEARS. */
  interest: InterestScenario | null;
  /** How long interest alone would take, even when that's too far off to count. */
  interestYears: number | null;
  /**
   * When no price fall can do it: the health factor if every non-stable collateral went to zero.
   * "Safe even if WBTC goes to $0".
   */
  safeAtZero: { symbols: string[]; hf: number } | null;
  borrowRate: number;
  earnRate: number;
  choice: Choice | null;
  outcome: Outcome | null;
}

function avgRate(lines: Position["collateral"]): number {
  const total = lines.reduce((a, l) => a + l.amount * l.price, 0);
  if (total <= 0) return 0;
  return lines.reduce((a, l) => a + l.amount * l.price * (l.rate ?? 0), 0) / total;
}

function makeOutcome(cause: Outcome["cause"], atTrigger: Position, typical: Liquidation | null): Outcome | null {
  if (!typical) return null;
  const all = allLiquidations(atTrigger).map((l) => l.lossUsd);
  const yoursUsd = Math.max(0, netWorthUsd(atTrigger));
  return {
    cause,
    typical,
    crash: likeliestLiquidation(atTrigger, 1),
    range: all.length > 1 ? { min: Math.min(...all), max: Math.max(...all) } : null,
    atTrigger,
    yoursUsd,
    keptUsd: Math.max(0, yoursUsd - typical.lossUsd),
  };
}

/** What a liquidation started by `choice` would look like. */
export function outcomeFor(pos: Position, a: Pick<Analysis, "hf" | "drop" | "interest">, choice: Choice): Outcome | null {
  if (a.hf < 1) return makeOutcome("now", pos, likeliestLiquidation(pos));
  if (choice.kind === "market" && a.drop !== null) {
    const at = marketDrop(pos, Math.min(0.999999, a.drop + 1e-9));
    return makeOutcome("market", at, likeliestLiquidation(at));
  }
  if (choice.kind === "asset") {
    const s = scenarioAt(pos, choice.symbol);
    return s ? makeOutcome("asset", s.atTrigger, s.typical) : null;
  }
  if (choice.kind === "interest" && a.interest) {
    return makeOutcome("interest", a.interest.atTrigger, a.interest.typical);
  }
  return null;
}

export function analyze(pos: Position): Analysis {
  const hf = healthFactor(pos);
  const family = sharedFamily(pos);
  const hasLoan = debtUsd(pos) > 0 && collateralUsd(pos) > 0;
  const drop = hasLoan ? marketDropTrigger(pos) : null;
  const volatile = volatileSymbols(pos);
  const assets = hasLoan ? findTriggers(pos) : [];
  const anyInterest = hasLoan ? interestScenario(pos) : null;
  const interest = anyInterest && anyInterest.years <= REALISTIC_YEARS ? anyInterest : null;
  const loop = loopInfo(pos);
  const volatileCollateral = [...new Set(pos.collateral.filter((l) => !isStable(l.symbol)).map((l) => l.symbol))];
  const safeAtZero =
    hasLoan && drop === null && hf >= 1 && volatileCollateral.length
      ? { symbols: volatileCollateral, hf: healthFactor(marketDrop(pos, 0.999999)) }
      : null;

  // Paired positions and loops: interest is the real risk. Otherwise prices, starting with a
  // market-wide drop when there's anything volatile to drop.
  let choice: Choice | null = null;
  if (hasLoan) {
    if (family && interest) choice = { kind: "interest" };
    else if (drop !== null) choice = { kind: "market" };
    else if (assets[0]) choice = { kind: "asset", symbol: assets[0].symbol };
    else if (interest) choice = { kind: "interest" };
  }
  const base = { hf, drop, interest };
  let outcome = hasLoan && (choice || hf < 1) ? outcomeFor(pos, base, choice ?? { kind: "market" }) : null;
  // Nothing realistic can start a liquidation: still price one at today's numbers, as a normal
  // liquidation would run (half of one loan), so "how much would I lose?" always has an answer.
  if (hasLoan && !outcome) outcome = makeOutcome("hypothetical", pos, likeliestLiquidation(pos, CLOSE_FACTOR));

  return {
    hf,
    collateralUsd: collateralUsd(pos),
    debtUsd: debtUsd(pos),
    family,
    loop,
    drop,
    volatile,
    assets,
    interest,
    interestYears: anyInterest?.years ?? null,
    safeAtZero,
    borrowRate: avgRate(pos.debt),
    earnRate: avgRate(pos.collateral),
    choice,
    outcome,
  };
}

/** Health factor after `years` of interest with prices held still. */
export const hfAfterYears = (pos: Position, years: number) => healthFactor(grow(pos, years));

/** Health factor after a market-wide drop. */
export const hfAfterDrop = (pos: Position, drop: number) => healthFactor(marketDrop(pos, drop));

/** Health factor with one price moved by `change` (−0.2 = a 20% fall). */
export const hfAfterAssetMove = (pos: Position, symbol: string, change: number) => {
  const now = [...pos.collateral, ...pos.debt].find((l) => l.symbol === symbol)?.price ?? 0;
  return healthFactor(withPrice(pos, symbol, now * (1 + change)));
};

/* ---------- The whole wallet ---------- */

export interface Summary {
  loans: number;
  totalCost: number;
  totalKept: number;
  totalYours: number;
  /** Collateral minus loans today, before any price move or interest. */
  totalNow: number;
  /** What moves each loan to its liquidation point: prices, interest, or both across loans. */
  causes: ("price" | "interest")[];
  /** Collateral and loans at the moment of liquidation, and right after it, across all loans. */
  sides: Sides;
  /** True when no loan has a realistic way to be liquidated: every cost is priced at today's numbers. */
  allHypothetical: boolean;
  anyLoop: boolean;
  liquidatableNow: number;
  /** Index (into the input) of the loan with the lowest health factor. */
  closest: number | null;
}

export function summarize(analyses: Analysis[]): Summary {
  const withLoan = analyses.map((a, i) => ({ a, i })).filter(({ a }) => a.debtUsd > 0);
  let closest: number | null = null;
  for (const { a, i } of withLoan) if (closest === null || a.hf < analyses[closest].hf) closest = i;
  const outcomes = withLoan.map(({ a }) => a.outcome).filter((o): o is Outcome => !!o);
  return {
    loans: withLoan.length,
    totalCost: outcomes.reduce((s, o) => s + o.typical.lossUsd, 0),
    totalKept: outcomes.reduce((s, o) => s + o.keptUsd, 0),
    totalYours: outcomes.reduce((s, o) => s + o.yoursUsd, 0),
    totalNow: withLoan.filter(({ a }) => a.outcome).reduce((s, { a }) => s + Math.max(0, a.collateralUsd - a.debtUsd), 0),
    sides: sumSides(outcomes.map((o) => sidesOf(o.typical))),
    allHypothetical: outcomes.length > 0 && outcomes.every((o) => o.cause === "hypothetical"),
    causes: [...new Set(outcomes.flatMap((o) => (o.cause === "now" || o.cause === "hypothetical" ? [] : [o.cause === "interest" ? ("interest" as const) : ("price" as const)])))],
    anyLoop: withLoan.some(({ a }) => a.loop.isLoop),
    liquidatableNow: withLoan.filter(({ a }) => a.hf < 1).length,
    closest,
  };
}

/* ---------- Collateral and loan, before and after ---------- */

export interface Sides {
  collateralBefore: number;
  collateralAfter: number;
  loanBefore: number;
  loanAfter: number;
}

/**
 * The two things a borrower actually watches, at the moment of a liquidation and right after:
 * the collateral they supplied and the loan they owe. Framed this way, nobody mistakes what's
 * left of the position for what's left of their money: the borrowed tokens stay with them.
 */
export function sidesOf(l: Liquidation): Sides {
  const collateralBefore = collateralUsd(l.before);
  const loanBefore = debtUsd(l.before);
  return {
    collateralBefore,
    collateralAfter: collateralBefore - l.seizedUsd,
    loanBefore,
    loanAfter: loanBefore - l.repaidUsd,
  };
}

export function sumSides(list: Sides[]): Sides {
  return list.reduce(
    (t, x) => ({
      collateralBefore: t.collateralBefore + x.collateralBefore,
      collateralAfter: t.collateralAfter + x.collateralAfter,
      loanBefore: t.loanBefore + x.loanBefore,
      loanAfter: t.loanAfter + x.loanAfter,
    }),
    { collateralBefore: 0, collateralAfter: 0, loanBefore: 0, loanAfter: 0 },
  );
}
