import { describe, expect, it } from "vitest";
import { addressState } from "@/lib/addressState";

describe("address box states", () => {
  it("tells typing, complete and impossible apart", () => {
    expect(addressState("")).toBe("empty");
    expect(addressState("0")).toBe("typing");
    expect(addressState("0x58B3")).toBe("typing");
    expect(addressState("0x58B313fFeD04F24e2aAE602f7e928081A170EbBC")).toBe("valid");
    expect(addressState("0x58B313fFeD04F24e2aAE602f7e928081A170EbBC1")).toBe("invalid");
    expect(addressState("0xZZ")).toBe("invalid");
    expect(addressState("hello")).toBe("invalid");
  });
});
