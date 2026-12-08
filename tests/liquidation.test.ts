import { describe, expect, it } from "vitest";
import {
  healthFactor,
  liquidate,
  liquidationPrice,
  netWorthUsd,
  type Position,
  scenarioAt,
  walkPrice,
  withPrice,
} from "@/lib/engine/liquidation";

// 10,000 MON at $0.05 ($500), LT 70%, bonus 15%. Borrowed 250 USDC.
const pos: Position = {
  collateral: [{ symbol: "WMON", amount: 10_000, price: 0.05, lt: 0.7, bonus: 0.15 }],
  debt: [{ symbol: "USDC", amount: 250, price: 1, lt: 0, bonus: 0 }],
};

describe("health factor", () => {
  it("is weighted collateral over debt", () => {
    expect(healthFactor(pos)).toBeCloseTo((500 * 0.7) / 250, 10);
  });
  it("is infinite with no debt", () => {
    expect(healthFactor({ collateral: pos.collateral, debt: [] })).toBe(Infinity);
  });
});

describe("liquidation price", () => {
  it("puts the health factor at exactly 1", () => {
    const lp = liquidationPrice(pos, "WMON")!;
    expect(lp.direction).toBe("down");
    expect(healthFactor(withPrice(pos, "WMON", lp.price))).toBeCloseTo(1, 10);
    expect(lp.price).toBeCloseTo(250 / (10_000 * 0.7), 10);
  });
  it("rises for a borrowed asset", () => {
    const flipped: Position = {
      collateral: [{ symbol: "USDC", amount: 500, price: 1, lt: 0.9, bonus: 0.05 }],
      debt: [{ symbol: "WMON", amount: 4_000, price: 0.05, lt: 0, bonus: 0 }],
    };
    const lp = liquidationPrice(flipped, "WMON")!;
    expect(lp.direction).toBe("up");
    expect(healthFactor(withPrice(flipped, "WMON", lp.price))).toBeCloseTo(1, 10);
  });
  it("is null with no debt", () => {
    expect(liquidationPrice({ collateral: pos.collateral, debt: [] }, "WMON")).toBeNull();
  });
});

describe("one liquidation", () => {
  const at = withPrice(pos, "WMON", 0.035); // HF 0.98
  it("repays half the debt and loses only the bonus on it", () => {
    const l = liquidate(at, 0, 0)!;
    expect(l.closeFactor).toBe(0.5);
    expect(l.repaidUsd).toBeCloseTo(125, 8);
    expect(l.lossUsd).toBeCloseTo(125 * 0.15, 8);
    // Net worth falls by exactly R × b.
    expect(netWorthUsd(at) - netWorthUsd(l.after)).toBeCloseTo(l.lossUsd, 8);
    expect(l.hfAfter).toBeGreaterThan(l.hfBefore);
  });
  it("repays everything below HF 0.95", () => {
    const deep = withPrice(pos, "WMON", 0.033); // HF 0.924
    expect(healthFactor(deep)).toBeLessThan(0.95);
    expect(liquidate(deep, 0, 0)!.closeFactor).toBe(1);
  });
  it("never takes more collateral than there is", () => {
    const underwater = withPrice(pos, "WMON", 0.02); // $200 collateral, $250 debt
    const l = liquidate(underwater, 0, 0)!;
    expect(l.capped).toBe(true);
    expect(l.seizedTokens).toBeCloseTo(10_000, 8);
    expect(l.repaidUsd).toBeCloseTo(200 / 1.15, 8);
  });
});

describe("scenario at the liquidation price", () => {
  it("costs the bonus on half the debt", () => {
    const s = scenarioAt(pos, "WMON")!;
    expect(s.typical.lossUsd).toBeCloseTo(125 * 0.15, 4);
    expect(s.crash!.lossUsd).toBeCloseTo(250 * 0.15, 4);
  });
  it("picks the most profitable collateral for the liquidator", () => {
    const two: Position = {
      collateral: [
        { symbol: "USDC", amount: 300, price: 1, lt: 0.9, bonus: 0.05 },
        { symbol: "WMON", amount: 6_000, price: 0.05, lt: 0.7, bonus: 0.15 },
      ],
      debt: [{ symbol: "AUSD", amount: 400, price: 1, lt: 0, bonus: 0 }],
    };
    expect(scenarioAt(two, "WMON")!.typical.collateralSymbol).toBe("WMON");
  });
});

describe("walking the price down", () => {
  it("splits the loss into the price move and the bonuses", () => {
    const w = walkPrice(pos, "WMON", 0.02);
    expect(w.events.length).toBeGreaterThan(0);
    const lost = netWorthUsd(w.start) - netWorthUsd(w.end);
    expect(lost).toBeCloseTo(w.priceLossUsd + w.totalLossUsd, 6);
  });
  it("does nothing while the position stays safe", () => {
    const w = walkPrice(pos, "WMON", 0.04);
    expect(w.events).toHaveLength(0);
  });
});
