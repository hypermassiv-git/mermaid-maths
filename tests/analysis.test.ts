import { describe, expect, it } from "vitest";
import {
  amountToReach,
  analyze,
  ledger,
  loopInfo,
  marketDrop,
  marketDropTrigger,
  summarize,
} from "@/lib/analysis";
import { allLiquidations, healthFactor, likeliestLiquidation, netWorthUsd, type Position, withPrice } from "@/lib/engine/liquidation";

const L = (symbol: string, amount: number, price: number, lt = 0, bonus = 0, rate = 0) => ({ symbol, amount, price, lt, bonus, rate });

// MON and BTC collateral, a stablecoin loan and a small MON loan.
const mixed: Position = {
  collateral: [L("WMON", 60_000, 0.02, 0.75, 0.15), L("WBTC", 0.01, 70_000, 0.75, 0.1), L("USDC", 300, 1, 0.9, 0.05)],
  debt: [L("AUSD", 1_200, 1, 0, 0, 0.07), L("WMON", 5_000, 0.02, 0, 0, 0.04)],
};

describe("market-wide drop", () => {
  it("lands exactly on HF 1 and leaves stablecoins alone", () => {
    const d = marketDropTrigger(mixed)!;
    expect(d).toBeGreaterThan(0);
    const moved = marketDrop(mixed, d);
    expect(healthFactor(moved)).toBeCloseTo(1, 9);
    expect(moved.collateral.find((l) => l.symbol === "USDC")!.price).toBe(1);
    expect(moved.debt.find((l) => l.symbol === "AUSD")!.price).toBe(1);
  });
  it("is null with only stablecoins", () => {
    const stable: Position = { collateral: [L("USDC", 1000, 1, 0.9, 0.05)], debt: [L("AUSD", 800, 1)] };
    expect(marketDropTrigger(stable)).toBeNull();
  });
});

describe("several loans and collaterals", () => {
  it("picks the most profitable pairing and gives a range", () => {
    const a = analyze(mixed);
    const o = a.outcome!;
    expect(o.cause).toBe("market");
    const all = allLiquidations(o.atTrigger).map((l) => l.lossUsd);
    expect(o.typical.lossUsd).toBeCloseTo(Math.max(...all), 9);
    expect(o.range!.min).toBeCloseTo(Math.min(...all), 9);
  });
});

describe("getting more room", () => {
  it("repaying or adding the suggested amount reaches the target", () => {
    const tight = withPrice(mixed, "WMON", 0.012);
    const r = amountToReach(tight, 1.5)!;
    const repaid: Position = {
      ...tight,
      debt: tight.debt.map((l) => (l.symbol === r.repay!.symbol ? { ...l, amount: l.amount - r.repay!.tokens } : l)),
    };
    expect(healthFactor(repaid)).toBeCloseTo(1.5, 9);
    const added: Position = {
      ...tight,
      collateral: tight.collateral.map((l) => (l.symbol === r.add!.symbol ? { ...l, amount: l.amount + r.add!.tokens } : l)),
    };
    expect(healthFactor(added)).toBeCloseTo(1.5, 9);
  });
  it("is null once the target is reached", () => {
    expect(amountToReach(mixed, 1.01)).toBeNull();
  });
});

describe("loops", () => {
  it("spots a PT-AUSD loop", () => {
    const loop: Position = { collateral: [L("PT-AUSD-17DEC2026", 12_000, 0.99, 0.96, 0.015)], debt: [L("AUSD", 11_500, 1)] };
    const info = loopInfo(loop);
    expect(info.isLoop).toBe(true);
    expect(info.leverage).toBeGreaterThan(20);
  });
  it("doesn't call MON against USDC a loop", () => {
    expect(loopInfo({ collateral: [L("WMON", 50_000, 0.02, 0.75, 0.15)], debt: [L("USDC", 500, 1)] }).isLoop).toBe(false);
  });
  it("doesn't call a light stablecoin pair a loop", () => {
    expect(loopInfo({ collateral: [L("USDC", 1000, 1, 0.9, 0.05)], debt: [L("AUSD", 300, 1)] }).isLoop).toBe(false);
  });
});

describe("the full picture", () => {
  it("changes by exactly the bonus", () => {
    const at = marketDrop(mixed, marketDropTrigger(mixed)! + 1e-6);
    const l = likeliestLiquidation(at)!;
    const g = ledger(l);
    expect(g.before.total - g.after.total).toBeCloseTo(l.lossUsd, 9);
    expect(g.before.total - g.before.borrowed + g.before.loan).toBeCloseTo(g.before.collateral, 9);
    expect(netWorthUsd(l.before) - netWorthUsd(l.after)).toBeCloseTo(l.lossUsd, 9);
  });
});

describe("summary", () => {
  it("adds up each loan liquidated once and finds the closest", () => {
    const safe: Position = { collateral: [L("WMON", 100_000, 0.02, 0.75, 0.15)], debt: [L("USDC", 300, 1)] };
    const a = [analyze(mixed), analyze(safe)];
    const s = summarize(a);
    expect(s.loans).toBe(2);
    expect(s.totalCost).toBeCloseTo(a[0].outcome!.typical.lossUsd + a[1].outcome!.typical.lossUsd, 9);
    expect(s.closest).toBe(a[0].hf < a[1].hf ? 0 : 1);
  });
});
