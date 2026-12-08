/** Reads the real chain. Run with `npm run check:live`. */
import { describe, expect, it } from "vitest";
import { readAllMarkets, readUserMarket } from "@/lib/data/onchain";
import { userMarketToPosition } from "@/lib/position";
import { healthFactor } from "@/lib/engine/liquidation";

const WALLETS = [
  "0xab7ba98987fec6d4931fb03f51ba24ad2539f68a",
  "0x58b313ffed04f24e2aae602f7e928081a170ebbc",
  "0xbf05d66af6643fc24b8e3c30076908460e91fe51",
] as const;

describe("live", () => {
  it("reads markets and matches the Pool's health factor", async () => {
    const markets = await readAllMarkets();
    for (const m of markets) {
      console.log(
        m.market.id,
        JSON.stringify(m.market.eModes),
        m.market.reserves
          .map((r) => `${r.symbol} $${r.priceUsd.toFixed(4)} LT${r.liquidationThreshold} B${r.liquidationBonus} E${r.eModeId}`)
          .join(" | "),
      );
    }
    let compared = 0;
    for (const w of WALLETS) {
      for (const m of markets) {
        const u = await readUserMarket(m, w);
        if (!u) continue;
        const ours = healthFactor(userMarketToPosition(u, m.market));
        console.log(w.slice(0, 8), m.market.id, "eMode", u.eModeId, "chain HF", u.healthFactor, "ours", ours);
        if (u.healthFactor !== null && u.healthFactor < 1e6) {
          expect(Math.abs(ours / u.healthFactor - 1)).toBeLessThan(0.001);
          compared++;
        }
      }
    }
    console.log("compared", compared);
  });
});
