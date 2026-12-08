import { describe, expect, it } from "vitest";
import { isWalletAddress } from "@/components/AddressForm";
import { healthText, money, price, roundNice, shortAddress, tokenAmount, usdCents } from "@/lib/format";

describe("formatting", () => {
  it("formats token amounts by size", () => {
    expect(tokenAmount(0)).toBe("0");
    expect(tokenAmount(0.00001)).toBe("<0.0001");
    expect(tokenAmount(7.064043)).toBe("7.06");
    expect(tokenAmount(56537.65)).toBe("56,538");
  });
  it("formats dollars with cents", () => {
    expect(usdCents(0.004)).toBe("<$0.01");
    expect(usdCents(1234.5)).toBe("$1,234.50");
  });
  it("formats prices by size", () => {
    expect(price(0.016412)).toBe("$0.01641");
    expect(price(1956.169)).toBe("$1,956.17");
  });
  it("shows a missing debt as no debt", () => {
    expect(healthText(Infinity)).toBe("No debt");
    expect(healthText(1.2345)).toBe("1.23");
  });
  it("rounds example amounts to two significant digits", () => {
    expect(roundNice(60_975.6)).toBe(61_000);
    expect(roundNice(913.2)).toBe(910);
  });
  it("shortens addresses without a middle dot", () => {
    expect(shortAddress("0x58B313fFeD04F24e2aAE602f7e928081A170EbBC")).toBe("0x58B3…EbBC");
  });
});

describe("address checks", () => {
  it("accepts only 0x plus 40 hex characters", () => {
    expect(isWalletAddress(" 0x58B313fFeD04F24e2aAE602f7e928081A170EbBC ")).toBe(true);
    expect(isWalletAddress("0x58B313")).toBe(false);
    expect(isWalletAddress("hello.nad")).toBe(false);
  });
});

describe("negative amounts", () => {
  it("use a true minus sign, never a hyphen", () => {
    expect(money(-12.5)).toBe("−$12.50");
    expect(money(-1234)).toBe("−$1,234");
    expect(money(-0.2)).not.toContain("-");
  });
});
