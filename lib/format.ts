/** Beginner-friendly number formatting. */

export function pct(rate: number, digits = 1): string {
  return `${(rate * 100).toFixed(digits)}%`;
}

export function usd(amount: number, digits = 0): string {
  // A true minus sign (U+2212), and no "−$0" for tiny negatives that round to zero.
  const sign = amount < 0 && Math.abs(amount) >= 0.5 * 10 ** -digits ? "\u2212" : "";
  return `${sign}$${Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

/** Token amounts: enough digits to be useful without a wall of decimals. */
export function tokenAmount(amount: number): string {
  if (amount === 0) return "0";
  if (amount < 0.0001) return "<0.0001";
  const digits = amount < 1 ? 4 : amount < 1000 ? 2 : 0;
  return amount.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

/** Dollar values with cents, and "<$0.01" for dust-sized amounts. */
export function usdCents(amount: number): string {
  if (amount > 0 && amount < 0.01) return "<$0.01";
  return usd(amount, 2);
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/** "12 days", "5 months", "3.2 years". */
export function duration(years: number): string {
  const days = years * 365;
  if (days < 1) return "less than a day";
  if (days < 60) return `${Math.round(days)} day${Math.round(days) === 1 ? "" : "s"}`;
  if (years < 2) return `${Math.round(years * 12)} months`;
  return `${Number(years.toFixed(1))} years`;
}

/** Percent with one decimal only when it says something: 15%, 2.5%. */
export function pctTidy(rate: number): string {
  return `${Number((rate * 100).toFixed(1))}%`;
}

/** Prices from $0.0001 to $70,000: four significant digits under $1, cents above. */
export function price(p: number): string {
  if (!Number.isFinite(p)) return "-";
  if (p >= 1) return usd(p, 2);
  if (p <= 0) return "$0";
  return `$${Number(p.toPrecision(4))}`;
}

/** Dollar amounts: cents under $100 (dropped when they're .00), whole dollars above. */
export function money(amount: number): string {
  const whole = Math.abs(Math.round(amount * 100)) % 100 === 0;
  if (Math.abs(amount) < 100 && whole && Math.abs(amount) >= 1) return usd(amount, 0);
  if (Math.abs(amount) < 100) return (amount < 0 ? "\u2212" : "") + usdCents(Math.abs(amount));
  return usd(amount);
}

export function healthText(hf: number): string {
  if (!Number.isFinite(hf) || hf > 1e6) return "No debt";
  return hf >= 100 ? hf.toFixed(0) : hf.toFixed(2);
}

/** Tailwind text colour for a health factor. */
export function healthTone(hf: number): "text-low" | "text-medium" | "text-high" {
  if (hf < 1.1) return "text-high";
  if (hf < 1.5) return "text-medium";
  return "text-low";
}

/** Rounds to two significant digits, so example amounts look hand-typed. */
export function roundNice(x: number): number {
  if (x <= 0) return 0;
  const mag = 10 ** (Math.floor(Math.log10(x)) - 1);
  return Math.round(x / mag) * mag;
}

/** "3:45 PM", for the "Checked at" line shared with Wisdom of the Wind and Hook's Nook. */
export function clockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
