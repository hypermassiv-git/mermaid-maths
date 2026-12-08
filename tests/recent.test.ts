import { describe, expect, it } from "vitest";
import { MAX_RECENT, readRecent, removeRecent, saveRecent } from "@/lib/recent";

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

const A = "0xab7ba98987fec6d4931fb03f51ba24ad2539f68a";
const B = "0x58b313ffed04f24e2aae602f7e928081a170ebbc";
const C = "0x895dd34a49f448057d8f0c3c3fd570d62c7efd21";
const D = "0xbf05d66af6643fc24b8e3c30076908460e91fe51";

describe("recent wallets", () => {
  it("puts the latest first and caps the list", () => {
    const s = memory();
    for (const [i, a] of [A, B, C, D].entries()) saveRecent({ address: a, hf: 1.2, at: i }, s);
    const list = readRecent(s);
    expect(list).toHaveLength(MAX_RECENT);
    expect(list[0].address).toBe(D);
  });
  it("replaces an earlier entry whatever the letter case", () => {
    const s = memory();
    saveRecent({ address: A, hf: 1.1, at: 1 }, s);
    saveRecent({ address: A.toUpperCase().replace("0X", "0x"), hf: 1.3, at: 2 }, s);
    expect(readRecent(s)).toHaveLength(1);
    expect(readRecent(s)[0].hf).toBe(1.3);
  });
  it("forgets a wallet", () => {
    const s = memory();
    saveRecent({ address: A, hf: null, at: 1 }, s);
    expect(removeRecent(A, s)).toHaveLength(0);
  });
  it("never throws when storage is blocked or corrupted", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readRecent(blocked)).toEqual([]);
    expect(() => saveRecent({ address: A, hf: 1, at: 1 }, blocked)).not.toThrow();
    const junk = memory();
    junk.setItem("liquidation-calc:recent", "{not json");
    expect(readRecent(junk)).toEqual([]);
  });
});
