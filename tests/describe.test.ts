import { describe, expect, it } from "vitest";
import { analyze } from "@/lib/analysis";
import { choiceLabel, choices, dropSubject, midSentence, pegKind, pegNote } from "@/lib/describe";
import type { Position } from "@/lib/engine/liquidation";

const L = (symbol: string, amount: number, price: number, lt = 0, bonus = 0) => ({ symbol, amount, price, lt, bonus, rate: 0 });

// Mostly earnAUSD and WETH backing stablecoin loans, like the real wallet that prompted this.
const pos: Position = {
  collateral: [L("earnAUSD", 120_000, 1.05, 0.9, 0.05), L("WETH", 16, 1_950, 0.75, 0.1)],
  debt: [L("AUSD", 108_000, 1), L("USDT0", 15_000, 1), L("USDC", 95, 1)],
};

describe("naming a market-wide drop", () => {
  it("names the assets instead of saying crypto", () => {
    expect(dropSubject(["WMON"])).toBe("WMON");
    expect(dropSubject(["WMON", "shMON"])).toBe("WMON and shMON");
    expect(dropSubject(["WMON", "WETH", "shMON"])).toBe("MON and ETH");
    expect(dropSubject(["WBTC", "cbBTC", "WETH", "XAUt0"])).toBe("BTC, ETH and XAUt0");
  });
  it("uses the right verb", () => {
    const mixed: Position = {
      collateral: [L("WMON", 344_000, 0.0164, 0.75, 0.15), L("WETH", 14, 1_950, 0.75, 0.1), L("shMON", 188_000, 0.0271, 0.7, 0.15)],
      debt: [L("USDC", 3_000, 1), L("AUSD", 9_100, 1)],
    };
    const a = analyze(mixed);
    expect(choiceLabel(a, { kind: "market" })).toMatch(/^MON and ETH fall \d/);
  });
  it("keeps token names intact mid-sentence", () => {
    expect(midSentence("WMON falls 22%")).toBe("WMON falls 22%");
    expect(midSentence("shMON falls 22%")).toBe("shMON falls 22%");
    expect(midSentence("Interest")).toBe("interest");
  });
});

describe("stablecoin triggers", () => {
  it("knows plain, yield-bearing and PT dollar assets apart", () => {
    expect(pegKind("USDC")).toBe("plain");
    expect(pegKind("earnAUSD")).toBe("yield");
    expect(pegKind("PT-AUSD-17DEC2026")).toBe("pt");
    expect(pegKind("WMON")).toBeNull();
    expect(pegNote("WMON")).toBeNull();
  });

  it("calls a stablecoin move a depeg, and keeps falls for volatile assets", () => {
    const a = analyze(pos);
    const labels = choices(a).map((c) => choiceLabel(a, c));
    expect(labels.some((l) => l.includes("earnAUSD drops") && l.includes("off its peg"))).toBe(true);
    expect(labels.some((l) => /WETH falls/.test(l) || /prices fall/.test(l))).toBe(true);
  });

  it("puts volatile moves before depegs and drops depegs over 30%", () => {
    const a = analyze(pos);
    const list = choices(a);
    const firstDepeg = list.findIndex((c) => c.kind === "asset" && pegKind(c.symbol) !== null);
    const lastVolatile = list.reduce((i, c, n) => (c.kind === "market" || (c.kind === "asset" && pegKind(c.symbol) === null) ? n : i), -1);
    if (firstDepeg >= 0) expect(lastVolatile).toBeLessThan(firstDepeg);
    for (const c of list) {
      if (c.kind !== "asset" || (pegKind(c.symbol) !== "plain" && pegKind(c.symbol) !== "yield")) continue;
      const t = a.assets.find((x) => x.symbol === c.symbol)!;
      expect(Math.abs(t.lp.change)).toBeLessThanOrEqual(0.3);
    }
  });
});
