import { describe, expect, it } from "vitest";
import { grow, healthFactor, interestScenario, interestTimeToLiquidation, type Position } from "@/lib/engine/liquidation";
import { familyOf, sharedFamily } from "@/lib/families";

// A tight stablecoin loop: HF 1.03, collateral earns nothing, the loan costs 7% a year.
const loop: Position = {
  collateral: [{ symbol: "PT-AUSD-17DEC2026", amount: 10_000, price: 1, lt: 0.96, bonus: 0.015, rate: 0 }],
  debt: [{ symbol: "AUSD", amount: 9_320, price: 1, lt: 0, bonus: 0, rate: 0.07 }],
};

describe("interest", () => {
  it("finds when interest alone reaches HF 1", () => {
    const t = interestTimeToLiquidation(loop)!;
    // 9,600 / 9,320 = e^(0.07 t)
    expect(t).toBeCloseTo(Math.log(9_600 / 9_320) / 0.07, 4);
    expect(healthFactor(grow(loop, t))).toBeCloseTo(1, 6);
  });
  it("never happens when collateral earns more than the loan costs", () => {
    const earning: Position = {
      collateral: [{ ...loop.collateral[0], rate: 0.08 }],
      debt: loop.debt,
    };
    expect(interestTimeToLiquidation(earning)).toBeNull();
  });
  it("prices a liquidation at that moment", () => {
    const s = interestScenario(loop)!;
    expect(s.typical.closeFactor).toBe(0.5);
    expect(s.typical.lossUsd).toBeCloseTo(s.typical.repaidUsd * 0.015, 6);
  });
});

describe("families", () => {
  it("groups dated PTs with their underlying", () => {
    expect(familyOf("PT-AUSD-8OCT2026")).toBe("stable");
    expect(familyOf("PT-shMON-18MAR2027")).toBe("mon");
  });
  it("spots a same-family position", () => {
    expect(sharedFamily(loop)).toBe("stable");
    expect(
      sharedFamily({ collateral: [{ symbol: "WMON", amount: 1, price: 1, lt: 0.7, bonus: 0.1 }], debt: loop.debt }),
    ).toBeNull();
  });
});
