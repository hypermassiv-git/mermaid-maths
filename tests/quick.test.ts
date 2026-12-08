import { describe, expect, it } from "vitest";
import { analyze } from "@/lib/analysis";
import { MOCK_MARKETS } from "@/lib/data/mock";
import { nearestTrigger } from "@/lib/describe";
import { draftToUserMarket } from "@/lib/draft";
import { collateralUsd, debtUsd, healthFactor } from "@/lib/engine/liquidation";
import { userMarketToPosition } from "@/lib/position";
import { quickDefaults, quickDraft } from "@/lib/quick";

const main = MOCK_MARKETS.find((m) => m.id === "main")!;
const run = (q: Parameters<typeof quickDraft>[1]) => {
  const pos = userMarketToPosition(draftToUserMarket(quickDraft(main, q)), main);
  return { pos, a: analyze(pos) };
};

describe("quick estimate", () => {
  it("turns dollar amounts into the same position the engine sees", () => {
    const { pos, a } = run({ collateral: "WMON", collateralUsd: 1000, borrowed: "USDC", borrowedUsd: 500 });
    expect(collateralUsd(pos)).toBeCloseTo(1000, 0);
    expect(debtUsd(pos)).toBeCloseTo(500, 0);
    // WMON's 75% threshold: 1,000 × 0.75 / 500.
    expect(healthFactor(pos)).toBeCloseTo(1.5, 2);
    expect(nearestTrigger(a)).toMatch(/^WMON falls/);
    expect(a.outcome!.typical.lossUsd).toBeGreaterThan(0);
  });
  it("recognises a stablecoin pair", () => {
    const { a } = run({ collateral: "USDC", collateralUsd: 1000, borrowed: "AUSD", borrowedUsd: 700 });
    expect(a.family).toBe("stable");
  });
  it("starts from WMON against USDC", () => {
    expect(quickDefaults(main)).toMatchObject({ collateral: "WMON", borrowed: "USDC" });
  });
  it("shows numbers that add up: today, minus the price fall, minus the penalty", () => {
    const { a } = run({ collateral: "WMON", collateralUsd: 1000, borrowed: "USDC", borrowedUsd: 700 });
    const o = a.outcome!;
    const today = a.collateralUsd - a.debtUsd;
    const lead = today - o.yoursUsd;
    expect(today).toBeCloseTo(300, 0);
    expect(today - lead - o.typical.lossUsd).toBeCloseTo(o.keptUsd, 9);
    // The user's example: $300 today, about $67 from WMON's fall, $52.50 penalty, $181 left.
    expect(lead).toBeCloseTo(66.67, 1);
    expect(o.typical.lossUsd).toBeCloseTo(52.5, 1);
    expect(o.keptUsd).toBeCloseTo(180.83, 1);
  });
  it("waits for both amounts", () => {
    const { a } = run({ collateral: "WMON", collateralUsd: 0, borrowed: "USDC", borrowedUsd: 500 });
    expect(a.outcome).toBeNull();
  });
});
