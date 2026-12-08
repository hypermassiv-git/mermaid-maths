/** Pieces shared by the Learn and loan walkthroughs, in the family style set by Wisdom of the Wind. */
import type { ReactNode } from "react";
import { Badge } from "@/components/Badge";
import { TokenIcon } from "@/components/TokenIcon";
import { money } from "@/lib/format";

export function Slide({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <div>
      <div className="label">{eyebrow}</div>
      <h3 className="mt-1.5 text-2xl font-semibold leading-tight sm:text-[1.75rem]">{title}</h3>
      <div className="mt-5">{children}</div>
    </div>
  );
}

/** The one inner surface used inside panels, shared with Wisdom of the Wind and Hook's Nook. */
export const WELL = "rounded-panel bg-white/[0.03] ring-1 ring-white/10";

export function Row({
  icon,
  title,
  body,
  tone = "violet",
  tag,
}: {
  icon: ReactNode;
  title: ReactNode;
  body: ReactNode;
  tone?: "violet" | "green";
  tag?: string;
}) {
  return (
    <li className={`${tone === "green" ? "rounded-panel bg-low/[0.06] ring-1 ring-low/30" : WELL} flex gap-3 p-3.5`}>
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-full ${tone === "green" ? "bg-low/15 text-low" : "bg-violet/20 text-lavender"}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{title}</span>
          {tag && <Badge tone="medium">{tag}</Badge>}
        </div>
        <div className="text-[13px] leading-relaxed text-ink-secondary">{body}</div>
      </div>
    </li>
  );
}

export function Strong({ children, className = "text-ink" }: { children: ReactNode; className?: string }) {
  return <span className={`font-semibold ${className}`}>{children}</span>;
}

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="mt-4 space-y-1.5 text-[13px] leading-relaxed text-ink-secondary">
      {items.map((it, i) => (
        <li key={i} className="flex gap-2">
          <span aria-hidden>•</span>
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}

export function TokenStack({ symbols, size = 30 }: { symbols: string[]; size?: number }) {
  return (
    <span className="flex -space-x-2">
      {symbols.slice(0, 4).map((s) => (
        <span key={s} className="rounded-full ring-2 ring-surface" title={s}>
          <TokenIcon symbol={s} size={size} />
        </span>
      ))}
    </span>
  );
}

const STRIPE = "bg-[repeating-linear-gradient(135deg,rgba(177,110,255,0.7)_0_6px,rgba(177,110,255,0.4)_6px_12px)]";

/** Where the collateral goes in a liquidation: stays yours, repays the loan, the penalty. */
export function CollateralSplit({ total, stays, repaid, bonus }: { total: number; stays: number; repaid: number; bonus: number }) {
  const rows = [
    { label: "Stays yours", value: stays, fill: "bg-low/80", note: "Untouched" },
    { label: "Repays your loan", value: repaid, fill: STRIPE, note: "Not lost: it pays off what you owe" },
    { label: "Liquidation penalty", value: bonus, fill: "bg-medium/90", note: "Your actual cost. It's the liquidator's bonus, what pays them to repay your loan" },
  ];
  return (
    <div className={`${WELL} p-4`}>
      <div className="mb-3 flex justify-between gap-3 text-xs text-ink-muted">
        <span>Your {money(total)} of collateral</span>
        <span>Where it goes</span>
      </div>
      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <span className="text-sm font-semibold">{r.label}</span>
            <div>
              <div className="flex items-center gap-2">
                <div className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                  <div className={`h-full rounded-full ${r.fill}`} style={{ width: `${total > 0 ? Math.max(1.5, (r.value / total) * 100) : 0}%` }} />
                </div>
                <span className="w-16 shrink-0 text-right text-sm font-semibold tabular-nums">{money(r.value)}</span>
              </div>
              <div className="mt-0.5 text-[11px] text-ink-muted">{r.note}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The full picture, before and after: collateral, what you borrowed (still yours) and the loan
 * you owe. People who only watch their collateral think they lost what the liquidator took; this
 * shows most of it simply cancelled loan.
 */
export function LedgerView({
  before,
  after,
}: {
  before: { collateral: number; borrowed: number; loan: number; total: number };
  after: { collateral: number; borrowed: number; loan: number; total: number };
}) {
  const scale = Math.max(before.collateral, before.borrowed, before.loan, 1);
  const rows = [
    { label: "Your collateral", sub: "On Neverland", b: before.collateral, a: after.collateral, fill: "bg-low/80", sign: "" },
    { label: "What you borrowed", sub: "Still yours, in your wallet or whatever you used it for", b: before.borrowed, a: after.borrowed, fill: "bg-reward/70", sign: "" },
    { label: "Loan you owe", sub: "Counts against you", b: before.loan, a: after.loan, fill: "bg-violet-strong/70", sign: "−" },
  ];
  const change = after.total - before.total;
  return (
    <div className={`${WELL} p-4`}>
      <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] gap-x-3 text-xs text-ink-muted sm:grid-cols-[minmax(0,1fr)_6rem_6rem]">
        <span>The full picture</span>
        <span className="text-right">Before</span>
        <span className="text-right">After</span>
      </div>
      <div className="mt-3 space-y-3">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-center gap-x-3 sm:grid-cols-[minmax(0,1fr)_6rem_6rem]">
            <div className="min-w-0">
              <div className="text-sm font-semibold">{r.label}</div>
              <div className="truncate text-[11px] text-ink-muted">{r.sub}</div>
            </div>
            <Cell value={r.b} scale={scale} fill={r.fill} sign={r.sign} />
            <Cell value={r.a} scale={scale} fill={r.fill} sign={r.sign} changed={Math.abs(r.a - r.b) > 0.005} />
          </div>
        ))}
        <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-center gap-x-3 border-t border-white/10 pt-3 sm:grid-cols-[minmax(0,1fr)_6rem_6rem]">
          <div className="text-sm font-semibold">All together</div>
          <div className="text-right text-sm font-semibold tabular-nums">{money(before.total)}</div>
          <div className="text-right text-sm font-semibold tabular-nums">{money(after.total)}</div>
        </div>
      </div>
      <p className="mt-3 rounded-xl bg-medium/10 px-3 py-2 text-center text-[13px] font-semibold text-medium">
        Real change: {change < 0 ? "−" : "+"}
        {money(Math.abs(change))}, the liquidation penalty
      </p>
    </div>
  );
}

function Cell({ value, scale, fill, sign, changed }: { value: number; scale: number; fill: string; sign: string; changed?: boolean }) {
  return (
    <div className="text-right">
      <div className={`text-sm font-semibold tabular-nums ${changed ? "text-ink" : "text-ink-secondary"}`}>
        {sign}
        {money(value)}
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div className={`ml-auto h-full rounded-full ${fill}`} style={{ width: `${(value / scale) * 100}%` }} />
      </div>
    </div>
  );
}

/**
 * Perps vs Neverland, the core lesson, as two cards (two choices side by side). Neverland's
 * side shows the collateral split and the loan, never a single "left over" figure: the borrower
 * still holds what they borrowed, so a net number would read as if most of the collateral vanished.
 */
export function Comparison({
  collateral,
  repaid,
  penalty,
  borrowed,
  penaltyPct,
  asset,
}: {
  collateral: number;
  repaid: number;
  penalty: number;
  borrowed: number;
  penaltyPct: string;
  asset: string;
}) {
  const stays = collateral - repaid - penalty;
  const w = (v: number) => `${collateral > 0 ? (v / collateral) * 100 : 0}%`;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className={`${WELL} p-4`}>
        <div className="text-sm font-semibold">On a perps exchange</div>
        <div className="mt-4 flex h-5 items-center justify-center rounded-full bg-high/25 text-xs font-semibold text-high">
          Closed
        </div>
        <div className="mt-3 text-2xl font-semibold">Margin lost</div>
        <p className="mt-1 text-[13px] text-ink-muted">Your trade is closed and the margin behind it is gone.</p>
      </div>
      <div className="relative rounded-panel border border-low/35 bg-low/[0.05] p-4 shadow-[0_14px_36px_-18px_rgba(52,211,153,0.6)]">
        {/* Opaque backing so the box's border doesn't show through the tinted badge. */}
        <span className="absolute -top-3.5 right-3 rounded-full bg-surface">
          <Badge tone="low">Stays open</Badge>
        </span>
        <div className="text-sm font-semibold">On Neverland</div>
        <div className="mt-4 flex h-5 overflow-hidden rounded-full" aria-hidden>
          <div className="h-full bg-low/80" style={{ width: w(stays) }} />
          <div className={`h-full border-l-2 border-night-deep/60 ${STRIPE}`} style={{ width: w(repaid) }} />
          <div className="h-full flex-1 border-l-2 border-night-deep/60 bg-medium/90" />
        </div>
        <div className="mt-3 text-2xl font-semibold tabular-nums text-medium">{money(penalty)} penalty</div>
        <p className="mt-1 text-[13px] text-ink-muted">
          {money(repaid)} of your {asset} repays half your loan and {money(penalty)} is the {penaltyPct} penalty. The other {money(stays)} of{" "}
          {asset} stays yours, and so does the {money(borrowed)} you borrowed.
        </p>
      </div>
    </div>
  );
}
