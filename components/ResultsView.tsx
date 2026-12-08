"use client";

import { Badge, type BadgeTone } from "@/components/Badge";
import { TokenStack } from "@/components/steps";
import { HealthMeter, LinkIcon, ShieldIcon } from "@/components/visuals";
import type { Analysis, Summary } from "@/lib/analysis";
import type { Market } from "@/lib/data/types";
import { farInterestText, nearestPhrase, nearestTrigger, safeAtZeroText } from "@/lib/describe";
import { Breakdown } from "@/components/Breakdown";
import type { Draft } from "@/lib/draft";
import type { Position } from "@/lib/engine/liquidation";
import { healthText, healthTone, money } from "@/lib/format";

export interface LoanView {
  draft: Draft;
  market: Market;
  pos: Position;
  a: Analysis;
}

/** The wallet-wide answer, then one card per loan. */
export function ResultsView({
  title,
  subtitle,
  loans,
  summary,
  onOpen,
  actions,
  notes,
  busy = false,
}: {
  title: string;
  subtitle?: string;
  loans: LoanView[];
  summary: Summary;
  onOpen: (key: string) => void;
  actions?: React.ReactNode;
  notes?: React.ReactNode;
  /** Checking again: the answer stays up, dimmed, as in Wisdom of the Wind. */
  busy?: boolean;
}) {
  const closest = summary.closest !== null ? loans[summary.closest] : null;
  const many = summary.loans > 1;
  const markets = new Set(loans.map((l) => l.market.id)).size;
  const order = [...loans].sort((x, y) => x.a.hf - y.a.hf);

  return (
    <section aria-label="Your liquidation check" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <p className="label">Your liquidation check</p>
          <p className="mt-1 text-lg font-semibold">{title}</p>
          {subtitle && (
            <p className="text-xs text-ink-muted" aria-live="polite">
              {subtitle}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>

      <div className={`space-y-4 transition-opacity duration-200 ${busy ? "opacity-50" : ""}`}>
      {summary.loans > 0 && (
        <div className="panel relative overflow-hidden p-5 sm:p-6">
          <div className="pointer-events-none absolute -top-10 left-1/2 h-40 w-72 -translate-x-1/2 rounded-full bg-violet/20 blur-3xl" aria-hidden />
          <p className="label relative">
            {many ? `${summary.loans} loans in ${markets} market${markets === 1 ? "" : "s"}` : "Your loan"}
          </p>
          {summary.allHypothetical ? (
            <>
              <p className="relative mt-2 flex items-start gap-2.5 text-2xl font-semibold leading-tight sm:text-[1.75rem]">
                <ShieldIcon className="mt-1 size-6 shrink-0 text-low sm:size-7" />
                <span>{many ? "None of your loans can realistically be liquidated" : "Your loan can't realistically be liquidated"}</span>
              </p>
              <p className="relative mt-2 text-[15px] text-ink-secondary">
                No likely price move, and no amount of interest in the next few years, would push {many ? "them" : "it"} below 1. If it ever
                happened anyway, it would cost about <span className="font-semibold text-medium">{money(summary.totalCost)}</span>: the penalty
                on up to half of {many ? "each loan" : "the loan"}, at today&apos;s numbers. The rest of your collateral stays yours, and so does
                everything you borrowed.
              </p>
            </>
          ) : (
            <>
          <p className="relative mt-2 text-2xl font-semibold leading-tight sm:text-[1.75rem]">
            {many ? "If each of your loans were liquidated once, it would cost about " : "If your loan were liquidated, it would cost about "}
            <span className="text-medium">{money(summary.totalCost)}</span>
          </p>
          <p className="relative mt-2 text-[15px] text-ink-secondary">
            {(() => {
              const withOutcome = loans.filter((l) => l.a.outcome);
              const allLoops = withOutcome.every((l) => l.a.loop.isLoop);
              const single = withOutcome.length === 1 && withOutcome[0].pos.collateral.length === 1 ? withOutcome[0].pos.collateral[0].symbol : null;
              return (
                <Breakdown
                  sides={summary.sides}
                  penalty={summary.totalCost}
                  collateralName={single ?? "collateral"}
                  loans={many ? "loans" : "loan"}
                  collateralToday={withOutcome.reduce((s, l) => s + l.a.collateralUsd, 0)}
                  loanToday={withOutcome.reduce((s, l) => s + l.a.debtUsd, 0)}
                  borrowedStays={allLoops ? "none" : summary.anyLoop ? "some" : "all"}
                  loop={allLoops}
                />
              );
            })()}
          </p>
            </>
          )}
          <div className="relative mt-4 flex flex-wrap gap-2">
            {summary.liquidatableNow > 0 ? (
              <Badge tone="high">
                {summary.liquidatableNow === 1 ? "One loan" : `${summary.liquidatableNow} loans`} can be liquidated now
              </Badge>
            ) : (
              closest &&
              !summary.allHypothetical && (
                <Badge>
                  Closest: {closest.market.name}, {nearestPhrase(closest.a)}
                </Badge>
              )
            )}
            {summary.anyLoop && <Badge>Loops are measured against your own money</Badge>}
          </div>
        </div>
      )}

      <div className="grid gap-3">
        {order.map((l) => (
          <LoanCard key={l.draft.key} loan={l} onOpen={() => onOpen(l.draft.key)} />
        ))}
      </div>

      {notes}
      </div>
    </section>
  );
}

function LoanCard({ loan, onOpen }: { loan: LoanView; onOpen: () => void }) {
  const { a, pos, market } = loan;
  const o = a.outcome;
  const eMode = loan.draft.eModeId > 0 ? market.eModes.find((e) => e.id === loan.draft.eModeId) : undefined;
  return (
    <article className="panel p-5 sm:p-6" aria-label={market.name}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-[0.02em]">{market.name}</h3>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {a.loop.isLoop && (
              <Tag tone="violet">
                <LinkIcon className="size-3" /> Loop, {a.loop.leverage.toFixed(a.loop.leverage < 10 ? 1 : 0)}x
              </Tag>
            )}
            {a.family && !a.loop.isLoop && (
              <Tag tone="low">
                <ShieldIcon className="size-3" /> Moves together
              </Tag>
            )}
            {eMode && <Tag>E-Mode: {eMode.label}</Tag>}
            {loan.draft.source === "wallet" && changed(loan.draft) && <Tag>Edited</Tag>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold text-ink-muted">Health factor</p>
          <p className={`text-2xl font-semibold leading-tight tabular-nums ${healthTone(a.hf)}`}>{healthText(a.hf)}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <Side label="Collateral" symbols={bySize(pos.collateral)} usd={a.collateralUsd} />
        <Side label="Loan" symbols={bySize(pos.debt)} usd={a.debtUsd} />
      </div>

      <div className="mt-4">
        <HealthMeter hf={a.hf} showLabels={false} />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-panel bg-white/[0.03] ring-1 ring-white/10 px-3.5 py-3">
          <dt className="text-xs text-ink-muted">Liquidation starts if</dt>
          <dd className="mt-0.5 font-semibold">{nearestTrigger(a)}</dd>
          {a.family && a.hf >= 1 && a.choice && <dd className="text-[11px] font-semibold text-low">Prices alone: unlikely</dd>}
          {!a.choice && a.hf >= 1 && (safeAtZeroText(a) || farInterestText(a)) && (
            <dd className="mt-1 text-[11px] font-semibold leading-snug text-low">{safeAtZeroText(a) ?? farInterestText(a)}</dd>
          )}
        </div>
        <div className="rounded-panel bg-white/[0.03] ring-1 ring-white/10 px-3.5 py-3">
          <dt className="text-xs text-ink-muted">{o?.cause === "hypothetical" ? "If it ever happened, about" : "It would cost about"}</dt>
          <dd className="mt-0.5 font-semibold text-medium">{o ? money(o.typical.lossUsd) : "-"}</dd>
          {o && (
            <dd className="text-[11px] text-ink-muted">
              {a.loop.isLoop ? `You'd keep ${money(o.keptUsd)} of your own money` : `For repaying ${money(o.typical.repaidUsd)} of your loan`}
            </dd>
          )}
        </div>
      </dl>

      <button type="button" className="btn-ghost mt-4 h-11 w-full justify-center font-semibold" onClick={onOpen}>
        Walk me through this loan <span aria-hidden>→</span>
      </button>
    </article>
  );
}

function Side({ label, symbols, usd }: { label: string; symbols: string[]; usd: number }) {
  return (
    // Icons above the amount on phones, beside it on wider screens, so the amount never gets cut off.
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
      <TokenStack symbols={symbols} size={26} />
      <div className="min-w-0">
        <p className="text-xs text-ink-muted">{label}</p>
        <p className="truncate font-semibold tabular-nums">{money(usd)}</p>
      </div>
    </div>
  );
}

function Tag({ children, tone }: { children: React.ReactNode; tone?: BadgeTone }) {
  return <Badge tone={tone}>{children}</Badge>;
}

const changed = (d: Draft) => d.edited === true;

/** Token symbols, biggest holding first, so the icon stack leads with what matters. */
const bySize = (lines: Position["collateral"]) =>
  [...lines].sort((x, y) => y.amount * y.price - x.amount * x.price).map((l) => l.symbol);
