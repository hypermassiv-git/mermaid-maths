/**
 * Liquidation math for Neverland, an Aave V3.0.x fork (every Pool reports POOL_REVISION 2).
 *
 * A liquidation is not a total loss. When the health factor drops below 1, anyone can repay part
 * of the loan. In return they take collateral worth the repaid amount plus a bonus. The borrower's
 * debt shrinks by the repaid amount and their collateral shrinks by that amount plus the bonus, so
 * the only thing the liquidation itself costs them is the bonus:
 *
 *   net worth before = C − D
 *   net worth after  = (C − R × (1 + b)) − (D − R) = C − D − R × b
 *
 * Aave V3.0 rules: a liquidator can repay up to 50% of one debt asset at a time, or all of it when
 * the health factor is below 0.95. The seized collateral is capped by what the borrower holds. The
 * protocol's share of the bonus comes out of the liquidator's cut, not the borrower's.
 *
 * Everything here is pure and works in token amounts and USD prices (plain numbers): the inputs are
 * display-precision estimates, not transaction amounts.
 */

export const CLOSE_FACTOR = 0.5;
export const FULL_CLOSE_HF = 0.95;

export interface Line {
  /** Asset symbol. Lines with the same symbol share one price. */
  symbol: string;
  amount: number;
  /** USD per token. */
  price: number;
  /** Liquidation threshold as a fraction (0.75). Only used for collateral. */
  lt: number;
  /** Liquidation bonus as a fraction (0.05 for 5%). Only used for collateral. */
  bonus: number;
  /** Yearly rate: what collateral earns, or what a loan costs. Missing means 0. */
  rate?: number;
}

export interface Position {
  collateral: Line[];
  debt: Line[];
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export const collateralUsd = (p: Position) => sum(p.collateral.map((l) => l.amount * l.price));
export const debtUsd = (p: Position) => sum(p.debt.map((l) => l.amount * l.price));
export const netWorthUsd = (p: Position) => collateralUsd(p) - debtUsd(p);
const weightedCollateral = (p: Position) => sum(p.collateral.map((l) => l.amount * l.price * l.lt));

/** Infinity when there is no debt. */
export function healthFactor(p: Position): number {
  const d = debtUsd(p);
  if (d <= 0) return Infinity;
  return weightedCollateral(p) / d;
}

export function withPrice(p: Position, symbol: string, price: number): Position {
  const set = (l: Line) => (l.symbol === symbol ? { ...l, price } : l);
  return { collateral: p.collateral.map(set), debt: p.debt.map(set) };
}

export interface LiquidationPrice {
  price: number;
  /** "down" when the price has to fall to trigger it (collateral), "up" when it has to rise (debt). */
  direction: "down" | "up";
  /** Signed change from today's price, as a fraction (−0.32 = a 32% fall). */
  change: number;
}

/**
 * The price of `symbol` at which the health factor reaches exactly 1, with every other price held
 * still. Both sides are linear in the price, so it solves A + a × x = B + b × x. Null when moving this
 * price alone can never trigger a liquidation (no debt, or it would need a price of zero or less).
 */
export function liquidationPrice(p: Position, symbol: string): LiquidationPrice | null {
  const current = [...p.collateral, ...p.debt].find((l) => l.symbol === symbol)?.price;
  if (current === undefined || current <= 0 || debtUsd(p) <= 0) return null;
  const mine = (l: Line) => l.symbol === symbol;
  const a = sum(p.collateral.filter(mine).map((l) => l.amount * l.lt));
  const A = sum(p.collateral.filter((l) => !mine(l)).map((l) => l.amount * l.price * l.lt));
  const b = sum(p.debt.filter(mine).map((l) => l.amount));
  const B = sum(p.debt.filter((l) => !mine(l)).map((l) => l.amount * l.price));
  if (Math.abs(a - b) < 1e-12) return null;
  const x = (B - A) / (a - b);
  if (!Number.isFinite(x) || x <= 0) return null;
  const direction = a > b ? "down" : "up";
  // Already liquidatable, or the price would have to move the "wrong" way.
  if ((direction === "down" && x > current) || (direction === "up" && x < current)) {
    return healthFactor(p) < 1 ? { price: x, direction, change: x / current - 1 } : null;
  }
  return { price: x, direction, change: x / current - 1 };
}

export interface Liquidation {
  collateralSymbol: string;
  debtSymbol: string;
  bonus: number;
  /** 0.5 or 1. */
  closeFactor: number;
  repaidTokens: number;
  repaidUsd: number;
  seizedTokens: number;
  seizedUsd: number;
  /** What the borrower loses: the bonus on the repaid amount. */
  lossUsd: number;
  /** True when the seizure was capped by the collateral balance. */
  capped: boolean;
  hfBefore: number;
  hfAfter: number;
  before: Position;
  after: Position;
}

/**
 * One liquidation call at today's prices, the way Aave V3.0's LiquidationLogic sizes it.
 * `forceCloseFactor` models a fast crash that skips straight past HF 0.95.
 */
export function liquidate(
  p: Position,
  collateralIndex: number,
  debtIndex: number,
  forceCloseFactor?: number,
): Liquidation | null {
  const hf = healthFactor(p);
  const coll = p.collateral[collateralIndex];
  const debt = p.debt[debtIndex];
  if (!coll || !debt || coll.amount <= 0 || debt.amount <= 0 || coll.price <= 0 || debt.price <= 0) return null;
  const closeFactor = forceCloseFactor ?? (hf < FULL_CLOSE_HF ? 1 : CLOSE_FACTOR);

  let repaidTokens = debt.amount * closeFactor;
  let seizedTokens = (repaidTokens * debt.price * (1 + coll.bonus)) / coll.price;
  let capped = false;
  if (seizedTokens > coll.amount) {
    capped = true;
    seizedTokens = coll.amount;
    repaidTokens = (seizedTokens * coll.price) / (1 + coll.bonus) / debt.price;
  }

  const after: Position = {
    collateral: p.collateral.map((l, i) => (i === collateralIndex ? { ...l, amount: l.amount - seizedTokens } : l)),
    debt: p.debt.map((l, i) => (i === debtIndex ? { ...l, amount: l.amount - repaidTokens } : l)),
  };
  const repaidUsd = repaidTokens * debt.price;
  const seizedUsd = seizedTokens * coll.price;
  return {
    collateralSymbol: coll.symbol,
    debtSymbol: debt.symbol,
    bonus: coll.bonus,
    closeFactor,
    repaidTokens,
    repaidUsd,
    seizedTokens,
    seizedUsd,
    lossUsd: seizedUsd - repaidUsd,
    capped,
    hfBefore: hf,
    hfAfter: healthFactor(after),
    before: p,
    after,
  };
}

/** Every collateral and debt pairing a liquidator could choose. */
export function allLiquidations(p: Position, forceCloseFactor?: number): Liquidation[] {
  const out: Liquidation[] = [];
  p.collateral.forEach((_, ci) =>
    p.debt.forEach((_, di) => {
      const l = liquidate(p, ci, di, forceCloseFactor);
      if (l && l.repaidUsd > 0) out.push(l);
    }),
  );
  return out;
}

/**
 * A liquidator's profit is the borrower's loss, so they pick the pairing that pays them most.
 * That makes the most expensive pairing the realistic one, not just the worst case.
 */
export function likeliestLiquidation(p: Position, forceCloseFactor?: number): Liquidation | null {
  const all = allLiquidations(p, forceCloseFactor);
  if (!all.length) return null;
  return all.reduce((best, l) => (l.lossUsd > best.lossUsd ? l : best));
}

export interface LiquidationScenario {
  trigger: LiquidationPrice;
  symbol: string;
  /** The position at the moment the health factor touches 1. */
  atTrigger: Position;
  /** A normal liquidation: half of one debt repaid. */
  typical: Liquidation;
  /** A fast crash where the whole debt asset is repaid at once. */
  crash: Liquidation | null;
}

/** What happens if `symbol` moves to its liquidation price and a liquidator acts right away. */
export function scenarioAt(p: Position, symbol: string): LiquidationScenario | null {
  const trigger = liquidationPrice(p, symbol);
  if (!trigger) return null;
  // Nudge just past the line so the health factor is a hair under 1.
  const nudge = trigger.direction === "down" ? 1 - 1e-9 : 1 + 1e-9;
  const atTrigger = healthFactor(p) < 1 ? p : withPrice(p, symbol, trigger.price * nudge);
  const typical = likeliestLiquidation(atTrigger);
  if (!typical) return null;
  return { trigger, symbol, atTrigger, typical, crash: likeliestLiquidation(atTrigger, 1) };
}

/** The position after `years` of interest: collateral grows at its supply rate, loans at their borrow rate. */
export function grow(p: Position, years: number): Position {
  const g = (l: Line) => ({ ...l, amount: l.amount * Math.exp((l.rate ?? 0) * years) });
  return { collateral: p.collateral.map(g), debt: p.debt.map(g) };
}

export const MAX_INTEREST_YEARS = 50;

/**
 * How long until interest alone brings the health factor down to 1, with prices held still.
 * Null when that never happens within MAX_INTEREST_YEARS (collateral earns as much as the loan
 * costs, or more). Zero when it's already below 1.
 */
export function interestTimeToLiquidation(p: Position): number | null {
  if (debtUsd(p) <= 0) return null;
  if (healthFactor(p) < 1) return 0;
  // Step a month at a time to find the first crossing, then narrow it down.
  let lo = 0;
  let hi: number | null = null;
  for (let m = 1; m <= MAX_INTEREST_YEARS * 12; m++) {
    const t = m / 12;
    if (healthFactor(grow(p, t)) < 1) {
      hi = t;
      break;
    }
    lo = t;
  }
  if (hi === null) return null;
  let top: number = hi;
  for (let i = 0; i < 40; i++) {
    const mid: number = (lo + top) / 2;
    if (healthFactor(grow(p, mid)) < 1) top = mid;
    else lo = mid;
  }
  return top;
}

export interface InterestScenario {
  years: number;
  atTrigger: Position;
  typical: Liquidation;
  crash: Liquidation | null;
}

/** What a liquidation costs once interest has pushed the health factor to 1. */
export function interestScenario(p: Position): InterestScenario | null {
  const years = interestTimeToLiquidation(p);
  if (years === null) return null;
  const atTrigger = years === 0 ? p : grow(p, years * (1 + 1e-9) + 1e-9);
  const typical = likeliestLiquidation(atTrigger);
  if (!typical) return null;
  return { years, atTrigger, typical, crash: likeliestLiquidation(atTrigger, 1) };
}

export interface WalkResult {
  /** Each liquidation along the way, in order. */
  events: Liquidation[];
  totalLossUsd: number;
  start: Position;
  end: Position;
  /** Net worth lost to the price move itself (what you'd lose even with no liquidation). */
  priceLossUsd: number;
}

/**
 * Moves `symbol` from today's price to `target` in small steps. Whenever the health factor dips
 * below 1, a liquidator steps in (picking the most profitable pairing) until it is back above 1.
 * By construction: net worth before − net worth after = priceLossUsd + totalLossUsd.
 */
export function walkPrice(p: Position, symbol: string, target: number, steps = 400): WalkResult {
  return walkPrices(p, { [symbol]: target }, steps);
}

/** Same as walkPrice, moving several prices together (each from today's price to its target). */
export function walkPrices(p: Position, targets: Record<string, number>, steps = 400): WalkResult {
  const start = p;
  const from: Record<string, number> = {};
  for (const l of [...p.collateral, ...p.debt]) if (l.symbol in targets) from[l.symbol] = l.price;
  let pos = p;
  let priceLossUsd = 0;
  const events: Liquidation[] = [];
  for (let s = 1; s <= steps; s++) {
    let moved = pos;
    for (const [symbol, target] of Object.entries(targets)) {
      const f = from[symbol] ?? target;
      moved = withPrice(moved, symbol, f + ((target - f) * s) / steps);
    }
    priceLossUsd += netWorthUsd(pos) - netWorthUsd(moved);
    pos = moved;
    for (let guard = 0; guard < 50 && healthFactor(pos) < 1; guard++) {
      const l = likeliestLiquidation(pos);
      if (!l || l.repaidUsd < 1e-9) break;
      events.push(l);
      pos = l.after;
    }
  }
  return { events, totalLossUsd: sum(events.map((e) => e.lossUsd)), start, end: pos, priceLossUsd };
}
