/** Plain-English labels for triggers, shared by the cards and the loan walkthrough. */
import type { Analysis, Choice } from "@/lib/analysis";
import { familyOf } from "@/lib/families";
import { duration, pctTidy } from "@/lib/format";

const FAMILY_SHORT = { mon: "MON", btc: "BTC", eth: "ETH", stable: "stablecoins" } as const;

const joinAnd = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/**
 * What a market-wide drop moves, named rather than "crypto": "WMON", "WMON and shMON",
 * "MON and ETH". Tokens that share a price (MON and its staking tokens) are named once by family.
 */
export function dropSubject(volatile: string[]): string {
  if (volatile.length <= 2 && new Set(volatile.map((s) => familyOf(s))).size === 1) return joinAnd(volatile);
  const names: string[] = [];
  for (const s of volatile) {
    const f = familyOf(s);
    const name = f ? FAMILY_SHORT[f] : s;
    if (!names.includes(name)) names.push(name);
  }
  return joinAnd(names);
}

/** "falls" for one thing, "fall" for several. */
const fallVerb = (subject: string) => (subject.includes(" and ") ? "fall" : "falls");

/** Lowercase a sentence's first letter for mid-sentence use, but leave token names (WMON, ETH, shMON) alone. */
export function midSentence(s: string): string {
  return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

/**
 * What kind of dollar asset this is, if any. Plain stablecoins and yield-bearing ones only move
 * when they lose their peg; PTs genuinely move with interest rates.
 */
export type PegKind = "plain" | "yield" | "pt";

export function pegKind(symbol: string): PegKind | null {
  if (familyOf(symbol) !== "stable") return null;
  const s = symbol.toUpperCase();
  if (s.startsWith("PT-")) return "pt";
  if (/^(EARNAUSD|SYZUSD)$/.test(s)) return "yield";
  return "plain";
}

/** A depeg is a dollar asset (not a PT) leaving $1. */
export const isDepeg = (symbol: string) => {
  const k = pegKind(symbol);
  return k === "plain" || k === "yield";
};

/** Stablecoin moves bigger than this are noise, not a risk worth a button. */
export const MAX_DEPEG = 0.3;

/** One short, calibrated line about how likely a stablecoin or PT move is. */
export function pegNote(symbol: string): string | null {
  const k = pegKind(symbol);
  if (k === "plain")
    return "Stablecoins rarely move this much. The biggest drop for a major one was about 13% (USDC, March 2023), and it recovered within days.";
  if (k === "yield") return "Yield-bearing stablecoins can drift more than plain ones, but large moves are still uncommon.";
  if (k === "pt") return "PT prices move with interest rates and climb back toward $1 as maturity nears, so big drops are uncommon.";
  return null;
}

/** "earnAUSD drops 18.9% off its peg", "WMON falls 22%". */
export function assetMoveLabel(symbol: string, direction: "down" | "up", change: number): string {
  const pct = pctTidy(Math.abs(change));
  if (isDepeg(symbol)) return `${symbol} ${direction === "down" ? "drops" : "rises"} ${pct} off its peg`;
  return `${symbol} ${direction === "down" ? "falls" : "rises"} ${pct}`;
}

/** Short label for one way a liquidation could start, e.g. "WMON falls 22%". */
export function choiceLabel(a: Analysis, c: Choice): string {
  if (c.kind === "market") {
    const subject = dropSubject(a.volatile);
    return a.drop === null ? `${subject} ${fallVerb(subject)}` : `${subject} ${fallVerb(subject)} ${pctTidy(a.drop)}`;
  }
  if (c.kind === "asset") {
    const t = a.assets.find((x) => x.symbol === c.symbol);
    if (!t) return c.symbol;
    return assetMoveLabel(t.symbol, t.lp.direction, t.lp.change);
  }
  return a.interest ? `~${duration(a.interest.years)} of interest` : "Interest";
}

/** The headline trigger for a loan card. */
export function nearestTrigger(a: Analysis): string {
  if (a.debtUsd <= 0) return "No loan";
  if (a.hf < 1) return "Could happen now";
  if (!a.choice) return "Nothing realistic";
  return choiceLabel(a, a.choice);
}

/** The headline trigger as the end of a sentence: "if WMON falls 22%", "after about 5 months of interest". */
export function nearestPhrase(a: Analysis): string {
  if (a.hf < 1) return "which can be liquidated now";
  if (!a.choice) return "though nothing realistic could liquidate it";
  if (a.choice.kind === "interest" && a.interest) return `after about ${duration(a.interest.years)} of interest`;
  return `if ${midSentence(choiceLabel(a, a.choice))}`;
}

const RANK = { none: 0, pt: 1, yield: 2, plain: 3 } as const;
const rank = (symbol: string) => RANK[pegKind(symbol) ?? "none"];

/**
 * Every way to start a liquidation worth offering as a choice, most realistic first: the
 * market-wide drop, single volatile assets, PTs, then stablecoins leaving their peg, then interest.
 * A single-asset fall is left out when it's the same as the market-wide drop, and a depeg of more
 * than MAX_DEPEG is left out as noise.
 */
export function choices(a: Analysis): Choice[] {
  const out: Choice[] = [];
  if (a.drop !== null) out.push({ kind: "market" });
  const assets = a.assets
    .filter((t) => {
      const sameAsMarket = a.drop !== null && t.lp.direction === "down" && a.volatile.length === 1 && a.volatile[0] === t.symbol;
      const tooBigDepeg = isDepeg(t.symbol) && Math.abs(t.lp.change) > MAX_DEPEG;
      return !sameAsMarket && !tooBigDepeg;
    })
    .sort((x, y) => rank(x.symbol) - rank(y.symbol));
  for (const t of assets) out.push({ kind: "asset", symbol: t.symbol });
  if (a.interest) out.push({ kind: "interest" });
  return out;
}

export const sameChoice = (x: Choice | null, y: Choice | null) =>
  !!x && !!y && x.kind === y.kind && (x.kind !== "asset" || (y.kind === "asset" && x.symbol === y.symbol));

/** "Safe even if WBTC goes to $0 (health factor would be 1.94)". */
export function safeAtZeroText(a: Analysis): string | null {
  if (!a.safeAtZero) return null;
  const names = a.safeAtZero.symbols;
  const subject = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `Safe even if ${subject} ${names.length === 1 ? "goes" : "go"} to $0 (health factor would be ${a.safeAtZero.hf.toFixed(2)})`;
}

/** "Interest alone would take about 31 years", only when it's too far off to count as a trigger. */
export function farInterestText(a: Analysis): string | null {
  if (a.interest || a.interestYears === null) return null;
  return `Interest alone would take about ${Math.round(a.interestYears)} years`;
}
