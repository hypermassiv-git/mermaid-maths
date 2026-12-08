/**
 * Guards against "bogus number" results like the one where a very safe loan was priced 31 years
 * into the future. Thousands of random positions, built from the real asset list, must always give
 * numbers that come from today's position or a realistic trigger.
 */
import { describe, expect, it } from "vitest";
import { analyze, MAX_PEG_MOVE, REALISTIC_YEARS } from "@/lib/analysis";
import { MOCK_MARKETS } from "@/lib/data/mock";
import { collateralUsd, debtUsd, type Position } from "@/lib/engine/liquidation";
import { familyOf } from "@/lib/families";
import { userMarketToPosition } from "@/lib/position";

// Small deterministic random generator so failures can be reproduced.
let seed = 42;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];

function randomPosition(): Position {
  const market = pick(MOCK_MARKETS);
  const colls = market.reserves.filter((r) => r.collateralEnabled && r.liquidationThreshold >= 0.01);
  const debts = market.reserves.filter((r) => r.borrowingEnabled);
  const supplies = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => {
    const r = pick(colls);
    return { symbol: r.symbol, amount: (10 ** (1 + rand() * 4)) / r.priceUsd, collateral: true };
  });
  const borrows = Array.from({ length: 1 + Math.floor(rand() * 2) }, () => {
    const r = pick(debts);
    return { symbol: r.symbol, amount: (10 ** (1 + rand() * 4)) / r.priceUsd };
  });
  const eMode = market.eModes.length && rand() < 0.3 ? pick(market.eModes).id : 0;
  return userMarketToPosition({ marketId: market.id, eModeId: eMode, supplies, borrows, healthFactor: null }, market);
}

describe("no bogus numbers, across thousands of random positions", () => {
  const cases = Array.from({ length: 3000 }, randomPosition).filter((p) => debtUsd(p) > 0 && collateralUsd(p) > 0);

  it("only uses interest as a trigger when it gets there within the realistic window", () => {
    for (const p of cases) {
      const a = analyze(p);
      if (a.interest) expect(a.interest.years).toBeLessThanOrEqual(REALISTIC_YEARS);
      if (a.outcome?.cause === "interest") expect(a.interest).not.toBeNull();
    }
  });

  it("never offers a dollar asset moving more than 30% as a trigger", () => {
    for (const p of cases) {
      for (const t of analyze(p).assets) {
        if (familyOf(t.symbol) === "stable") expect(Math.abs(t.lp.change)).toBeLessThanOrEqual(MAX_PEG_MOVE + 1e-9);
      }
    }
  });

  it("always has an answer, and it's sane", () => {
    for (const p of cases) {
      const a = analyze(p);
      const o = a.outcome!;
      expect(o).toBeTruthy();
      const l = o.typical;
      for (const v of [l.repaidUsd, l.seizedUsd, l.lossUsd, o.keptUsd, o.yoursUsd]) expect(Number.isFinite(v)).toBe(true);
      // The cost is never negative and never more than the collateral taken.
      expect(l.lossUsd).toBeGreaterThanOrEqual(-1e-9);
      expect(l.seizedUsd).toBeLessThanOrEqual(collateralUsd(l.before) + 1e-6);
      // At most the whole of one loan is repaid.
      expect(l.repaidUsd).toBeLessThanOrEqual(debtUsd(l.before) + 1e-6);
      // The penalty is never more than the asset's stated rate on what's repaid.
      expect(l.lossUsd).toBeLessThanOrEqual(l.repaidUsd * l.bonus + 1e-6);
    }
  });

  it("never prices a liquidation on a position grown far beyond today's", () => {
    for (const p of cases) {
      const o = analyze(p).outcome!;
      // Over at most 5 years at these rates, the loan can't more than double.
      expect(debtUsd(o.atTrigger)).toBeLessThanOrEqual(debtUsd(p) * 2);
      // Prices only ever move down for a trigger (or stay), so collateral never grows past
      // interest on today's amount.
      expect(collateralUsd(o.atTrigger)).toBeLessThanOrEqual(collateralUsd(p) * 2);
    }
  });

  it("calls a loan safe only when it really is", () => {
    for (const p of cases) {
      const a = analyze(p);
      if (a.outcome?.cause === "hypothetical") {
        expect(a.hf).toBeGreaterThanOrEqual(1);
        expect(a.choice).toBeNull();
        if (a.safeAtZero) expect(a.safeAtZero.hf).toBeGreaterThanOrEqual(1);
      }
    }
  });
});
