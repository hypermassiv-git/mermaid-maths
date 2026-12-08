import { describe, expect, it } from "vitest";
import { analyze, REALISTIC_YEARS, summarize } from "@/lib/analysis";
import { nearestTrigger, safeAtZeroText } from "@/lib/describe";
import type { Position } from "@/lib/engine/liquidation";

// The wallet that exposed the bug: USDC alone covers the AUSD loan about twice over, so no price
// fall can liquidate it, and interest would take decades.
const safe: Position = {
  collateral: [
    { symbol: "USDC", amount: 21_693, price: 1, lt: 0.9, bonus: 0.05, rate: 0.015 },
    { symbol: "WBTC", amount: 0.4569, price: 47_800, lt: 0.75, bonus: 0.1, rate: 0 },
  ],
  debt: [{ symbol: "AUSD", amount: 10_040, price: 1, lt: 0, bonus: 0, rate: 0.06 }],
};

describe("a loan nothing realistic can liquidate", () => {
  const a = analyze(safe);

  it("doesn't treat decades of interest as a trigger", () => {
    expect(a.interestYears!).toBeGreaterThan(REALISTIC_YEARS);
    expect(a.interest).toBeNull();
    expect(a.choice).toBeNull();
    expect(nearestTrigger(a)).toBe("Nothing realistic");
  });

  it("says it's safe even if WBTC goes to zero", () => {
    // 21,693 × 0.9 / 10,040
    expect(a.safeAtZero!.hf).toBeCloseTo((21_693 * 0.9) / 10_040, 2);
    expect(safeAtZeroText(a)).toMatch(/^Safe even if WBTC goes to \$0/);
  });

  it("still prices a liquidation at today's numbers, never a projected future", () => {
    const o = a.outcome!;
    expect(o.cause).toBe("hypothetical");
    // Half the loan repaid, taken from WBTC (the 10% penalty pays the liquidator most).
    expect(o.typical.repaidUsd).toBeCloseTo(5_020, 0);
    expect(o.typical.lossUsd).toBeCloseTo(502, 0);
    // Collateral before is today's, not grown by decades of interest.
    expect(o.atTrigger).toBe(safe);
  });

  it("flags the whole wallet as safe", () => {
    expect(summarize([a]).allHypothetical).toBe(true);
  });
});
