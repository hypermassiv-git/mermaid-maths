"use client";

import { type ReactNode, useMemo, useState } from "react";
import { ModalShell } from "@/components/ModalShell";
import { PositionEditor } from "@/components/PositionEditor";
import type { LoanView } from "@/components/ResultsView";
import { Badge } from "@/components/Badge";
import { Bullets, CollateralSplit, LedgerView, Row, Slide, Strong, WELL } from "@/components/steps";
import { TokenIcon } from "@/components/TokenIcon";
import {
  ArrowLeftIcon,
  ClockIcon,
  EyeIcon,
  HealthMeter,
  Legend,
  LinkIcon,
  MinusCircleIcon,
  PencilIcon,
  PlusCircleIcon,
  ShieldIcon,
  SplitBar,
  TrendDownIcon,
} from "@/components/visuals";
import { NEVERLAND_DASHBOARD } from "@/config/links";
import {
  amountToReach,
  type Analysis,
  type Choice,
  hfAfterAssetMove,
  hfAfterDrop,
  hfAfterYears,
  isStable,
  ledger,
  type Outcome,
  outcomeFor,
  sidesOf,
} from "@/lib/analysis";
import type { Market } from "@/lib/data/types";
import { assetMoveLabel, choiceLabel, choices, dropSubject, farInterestText, isDepeg, midSentence, pegNote, safeAtZeroText, sameChoice } from "@/lib/describe";
import type { Draft } from "@/lib/draft";
import { collateralUsd, healthFactor, netWorthUsd, type Position, walkPrices, withPrice } from "@/lib/engine/liquidation";
import { familyName } from "@/lib/families";
import { duration, healthText, healthTone, money, pctTidy, price, tokenAmount } from "@/lib/format";

const TARGET_HF = 1.5;

/** One loan, step by step, with the user's own numbers. Numbers can be changed inside the same window. */
export function LoanDetailModal({
  loan,
  markets,
  onChange,
  onReset,
  onClose,
  next,
  startEditing = false,
}: {
  loan: LoanView;
  markets: Market[];
  onChange: (d: Draft) => void;
  onReset?: () => void;
  onClose: () => void;
  /** The wallet's next loan, so the last step can carry on to it. */
  next?: { name: string; open: () => void };
  startEditing?: boolean;
}) {
  const { pos, a, market, draft } = loan;
  const [step, setStep] = useState(0);
  const [editing, setEditing] = useState(startEditing);
  const [picked, setPicked] = useState<Choice | null>(null);

  const options = useMemo(() => choices(a), [a]);
  const choice = options.find((c) => sameChoice(c, picked)) ?? a.choice;
  const outcome = useMemo(
    () => (a.hf < 1 ? a.outcome : choice ? outcomeFor(pos, a, choice) : a.outcome),
    [a, pos, choice],
  );

  const hasLoan = a.debtUsd > 0 && a.collateralUsd > 0;
  const slides: ReactNode[] = !hasLoan
    ? [<NoLoan key="none" lendingOnly={a.debtUsd <= 0} />]
    : [
        <YourPosition key="pos" pos={pos} a={a} />,
        <Triggers key="why" pos={pos} a={a} options={options} choice={choice} onPick={setPicked} />,
        ...(outcome ? [<WhatHappens key="what" o={outcome} a={a} choice={choice} />, <FullPicture key="full" o={outcome} a={a} />] : []),
        ...(outcome && a.hf >= 1 && choice && choice.kind !== "interest"
          ? [<KeepsFalling key={`fall-${choice.kind}-${choice.kind === "asset" ? choice.symbol : ""}`} pos={pos} a={a} choice={choice} />]
          : []),
        <MoreRoom key="room" pos={pos} a={a} />,
      ];
  const at = Math.min(step, slides.length - 1);
  const last = at === slides.length - 1;

  const headerAction = editing ? null : (
    <>
      {onReset && draft.edited && (
        <button type="button" onClick={onReset} className="h-9 rounded-full px-3 text-sm font-semibold text-ink-secondary transition-colors hover:bg-white/5">
          Reset
        </button>
      )}
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-lavender transition-colors hover:bg-white/5"
      >
        <PencilIcon className="size-4" /> <span className="hidden sm:inline">Change numbers</span>
        <span className="sm:hidden">Edit</span>
      </button>
    </>
  );

  return (
    <ModalShell
      title={editing ? "Change the numbers" : market.name}
      description={editing ? "Everything updates as you type." : `Step ${at + 1} of ${slides.length}`}
      onClose={onClose}
      headerAction={headerAction}
      dots={editing ? undefined : { count: slides.length, at }}
      footer={
        editing ? (
          <button
            type="button"
            className="btn-primary h-12 flex-1"
            onClick={() => {
              setEditing(false);
              setStep(0);
            }}
          >
            Show me
          </button>
        ) : (
          <>
            {at > 0 && (
              <button type="button" className="btn-ghost h-12 px-5" onClick={() => setStep(at - 1)} aria-label="Back">
                <ArrowLeftIcon />
              </button>
            )}
            {last ? (
              next ? (
                <button type="button" className="btn-primary h-12 min-w-0 flex-1" onClick={next.open}>
                  <span className="truncate">Next loan: {next.name}</span> <span aria-hidden className="shrink-0">→</span>
                </button>
              ) : (
                <button type="button" className="btn-primary h-12 min-w-0 flex-1" onClick={onClose}>
                  Back to my results
                </button>
              )
            ) : (
              <button type="button" className="btn-primary h-12 flex-1" onClick={() => setStep(at + 1)}>
                Next <span aria-hidden>→</span>
              </button>
            )}
          </>
        )
      }
    >
      {editing ? (
        <PositionEditor draft={draft} market={market} markets={markets} onChange={(d) => onChange({ ...d, edited: d.source === "wallet" ? true : d.edited })} />
      ) : (
        slides[at]
      )}
    </ModalShell>
  );
}

/* ---------- 1. Your position ---------- */

function YourPosition({ pos, a }: { pos: Position; a: Analysis }) {
  return (
    <Slide eyebrow="Your position" title={`You've borrowed ${money(a.debtUsd)} against ${money(a.collateralUsd)}`}>
      <div className="space-y-3">
        <Group
          title="Your collateral"
          hint="What you put in"
          total={a.collateralUsd}
          lines={pos.collateral}
          note={(l) => `${pctTidy(l.bonus)} penalty if liquidated`}
          smallWhat="collateral"
        />
        <Group
          title="Your loan"
          hint="What you borrowed and owe back"
          total={a.debtUsd}
          lines={pos.debt}
          note={(l) => `Costs ${pctTidy(l.rate ?? 0)} a year`}
          smallWhat="loans"
        />
      </div>
      <div className="mt-5">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <span className="text-sm font-semibold text-ink-secondary">Health factor</span>
          <span className={`text-sm font-semibold tabular-nums ${healthTone(a.hf)}`}>{healthText(a.hf)}</span>
        </div>
        <HealthMeter hf={a.hf} />
      </div>
      <p className="mt-4 text-[14px] leading-relaxed text-ink-secondary">
        {a.loop.isLoop ? (
          <>
            This is a loop: your own money is <Strong>{money(a.loop.ownMoney)}</Strong>, looped up to {money(a.collateralUsd)} (
            {a.loop.leverage.toFixed(a.loop.leverage < 10 ? 1 : 0)}x).{" "}
          </>
        ) : null}
        {a.hf < 1
          ? "It's below 1, so this position can be liquidated right now."
          : a.hf < 1.1
            ? a.family
              ? "Close to 1, which is normal for a pair that moves together."
              : "Close to 1. A small move could start a liquidation."
            : a.hf < 1.5
              ? "Some room, but worth keeping an eye on."
              : "Plenty of room."}
      </p>
    </Slide>
  );
}

/**
 * One side of the position, with its own heading, total and colour, so collateral and loan never
 * read as one list. Biggest first; leftovers under 1% of the side fold into one line.
 */
function Group({
  title,
  hint,
  total,
  lines,
  note,
  smallWhat,
}: {
  title: string;
  hint: string;
  total: number;
  lines: Position["collateral"];
  note: (l: Position["collateral"][number]) => string;
  smallWhat: string;
}) {
  const sorted = [...lines].sort((x, y) => y.amount * y.price - x.amount * x.price);
  const big = sorted.filter((l) => l.amount * l.price >= total * 0.01);
  const small = sorted.filter((l) => l.amount * l.price < total * 0.01);
  return (
    <section className={`${WELL} overflow-hidden`}>
      <header className="flex items-end justify-between gap-3 px-4 pb-2 pt-3">
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-[11px] text-ink-muted">{hint}</p>
        </div>
        <p className="text-lg font-semibold tabular-nums">{money(total)}</p>
      </header>
      <div className="divide-y divide-white/5 border-t border-white/5 px-1.5">
        {big.map((l) => (
          <TokenLine key={l.symbol} symbol={l.symbol} amount={l.amount} usd={l.amount * l.price} note={note(l)} />
        ))}
        {small.length > 0 && (
          <SmallLine
            count={small.length}
            usd={small.reduce((s, l) => s + l.amount * l.price, 0)}
            what={smallWhat}
            symbols={small.map((l) => l.symbol)}
          />
        )}
      </div>
    </section>
  );
}

function TokenLine({ symbol, amount, usd, note, negative }: { symbol: string; amount: number; usd: number; note: string; negative?: boolean }) {
  return (
    <div className="flex items-center gap-3 px-2.5 py-2.5">
      <TokenIcon symbol={symbol} size={28} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">
          {tokenAmount(amount)} {symbol}
        </div>
        <div className="text-[11px] text-ink-muted">{note}</div>
      </div>
      <div className={`text-sm font-semibold tabular-nums ${negative ? "text-ink-secondary" : ""}`}>
        {negative ? "−" : ""}
        {money(usd)}
      </div>
    </div>
  );
}

function SmallLine({ count, usd, what, symbols, negative }: { count: number; usd: number; what: string; symbols: string[]; negative?: boolean }) {
  return (
    <div className="flex items-center gap-3 px-2.5 py-2.5">
      <span className="flex size-7 items-center justify-center rounded-full bg-white/10 text-[11px] font-semibold text-ink-secondary">+{count}</span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">Small {what}</div>
        <div className="truncate text-[11px] text-ink-muted">{symbols.join(", ")}</div>
      </div>
      <div className="text-sm font-semibold tabular-nums text-ink-secondary">
        {negative ? "−" : ""}
        {money(usd)}
      </div>
    </div>
  );
}

/* ---------- 2. What could trigger it ---------- */

function Triggers({
  pos,
  a,
  options,
  choice,
  onPick,
}: {
  pos: Position;
  a: Analysis;
  options: Choice[];
  choice: Choice | null;
  onPick: (c: Choice) => void;
}) {
  if (a.hf < 1) {
    return (
      <Slide eyebrow="What could trigger it" title="It's already below 1">
        <p className="text-[14px] leading-relaxed text-ink-secondary">
          Your health factor is {healthText(a.hf)}, so a liquidator could step in right now. The next steps show what that
          would cost.
        </p>
      </Slide>
    );
  }
  return (
    <Slide eyebrow="What could trigger it" title={options.length ? "What would push it below 1" : "Nothing realistic could"}>
      {a.family && (
        <ul className="mb-3">
          <Row
            tone="green"
            icon={<ShieldIcon className="size-[17px]" />}
            title="Your collateral and loan move together"
            body={`Both are ${familyName(a.family)}, so a market swing moves both sides at once. Prices alone are unlikely to do it.`}
          />
        </ul>
      )}
      {options.length === 0 ? (
        <ul className="space-y-2.5">
          {safeAtZeroText(a) && (
            <Row tone="green" icon={<ShieldIcon className="size-[17px]" />} title={safeAtZeroText(a)!} body="Your other collateral covers the loan on its own." />
          )}
          <Row
            tone="green"
            icon={<ClockIcon className="size-[17px]" />}
            title={farInterestText(a) ?? "Interest can't do it"}
            body={
              a.interestYears !== null
                ? `Far too long to count: rates, prices and your position will change many times before then. Your loan costs ${pctTidy(a.borrowRate)} a year and your collateral earns ${pctTidy(a.earnRate)}.`
                : `Your collateral earns ${pctTidy(a.earnRate)} a year, at least as much as your loan costs.`
            }
          />
        </ul>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What happens">
            {options.map((c) => {
              const on = sameChoice(c, choice);
              return (
                <button
                  key={c.kind === "asset" ? c.symbol : c.kind}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onPick(c)}
                  className={`flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
                    on ? "border-white/30 bg-white/10 text-ink" : "border-white/10 text-ink-muted hover:text-ink"
                  }`}
                >
                  {c.kind === "interest" ? (
                    <ClockIcon className="size-4" />
                  ) : (
                    <TrendDownIcon
                      className={`size-4 ${c.kind === "asset" && a.assets.find((t) => t.symbol === c.symbol)?.lp.direction === "up" ? "-scale-y-100" : ""}`}
                    />
                  )}
                  {choiceLabel(a, c)}
                  {c.kind === "asset" && isDepeg(c.symbol) && (
                    <Badge tone="low" className="px-2 py-0.5">Rare</Badge>
                  )}
                </button>
              );
            })}
          </div>
          {choice && <TryIt key={choice.kind === "asset" ? choice.symbol : choice.kind} pos={pos} a={a} choice={choice} />}
        </>
      )}
    </Slide>
  );
}

/** A slider that moves the chosen thing and shows the health factor live. */
function TryIt({ pos, a, choice }: { pos: Position; a: Analysis; choice: Choice }) {
  const asset = choice.kind === "asset" ? a.assets.find((t) => t.symbol === choice.symbol) : undefined;
  const up = asset?.lp.direction === "up";
  const isInterest = choice.kind === "interest";
  const triggerAt = isInterest
    ? (a.interest?.years ?? 0) * 12
    : choice.kind === "market"
      ? (a.drop ?? 0) * 100
      : Math.abs(asset?.lp.change ?? 0) * 100;
  const depeg = choice.kind === "asset" && isDepeg(choice.symbol);
  const max = isInterest
    ? Math.min(600, Math.max(12, Math.ceil(triggerAt * 1.5)))
    : up || depeg
      ? Math.min(300, Math.max(20, Math.ceil(triggerAt * 1.6)))
      : 90;
  const [v, setV] = useState(0);

  const hf = isInterest
    ? hfAfterYears(pos, v / 12)
    : choice.kind === "market"
      ? hfAfterDrop(pos, v / 100)
      : hfAfterAssetMove(pos, choice.symbol, (up ? v : -v) / 100);
  const subject = choice.kind === "market" ? dropSubject(a.volatile) : choice.kind === "asset" ? choice.symbol : "";
  const verb = subject.includes(" and ") ? (up ? "rise" : "fall") : up ? "rises" : "falls";
  const moved = choice.kind === "asset" ? assetMoveLabel(choice.symbol, up ? "up" : "down", v / 100) : `${subject} ${verb} ${v}%`;
  const label = isInterest ? (v === 0 ? "Today" : `After ${duration(v / 12)}`) : v === 0 ? "Today's prices" : moved;
  const crossed = hf < 1;
  const note = choice.kind === "asset" ? pegNote(choice.symbol) : null;

  return (
    <div className={`${WELL} mt-4 p-4`}>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{label}</span>
        <span className={`text-xl font-semibold tabular-nums ${healthTone(hf)}`}>{healthText(hf)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={max}
        value={v}
        onChange={(e) => setV(Number(e.target.value))}
        aria-label={isInterest ? "Months of interest" : "Price move"}
        className="mt-3 w-full accent-brand-from"
      />
      <div className="mt-3">
        <HealthMeter hf={hf} />
      </div>
      <p className={`mt-3 text-[13px] font-semibold ${crossed ? "text-medium" : "text-ink-secondary"}`}>
        {crossed
          ? "Past the line: a liquidator could step in here."
          : isInterest
            ? `Drag to see time pass. With prices still, interest reaches the line after about ${duration(triggerAt / 12)}.`
            : `Drag to move prices. Liquidation can start at ${up ? "+" : "−"}${pctTidy(triggerAt / 100)}${
                asset ? `, when ${asset.symbol} reaches ${price(asset.lp.price)}` : ""
              }.`}
      </p>
      {choice.kind === "market" && a.volatile.length > 1 && (
        <p className="mt-1 text-[11px] text-ink-muted">
          {a.volatile.length === 2 ? "Both" : `All ${a.volatile.length}`} of {a.volatile.slice(0, -1).join(", ")} and {a.volatile[a.volatile.length - 1]} drop by the same
          share. Stablecoins stay at $1.
        </p>
      )}
      {note && (
        <p className="mt-3 flex gap-2 rounded-xl bg-low/10 px-3 py-2 text-[12px] leading-relaxed text-ink-secondary ring-1 ring-low/20">
          <ShieldIcon className="mt-0.5 size-4 shrink-0 text-low" />
          {note}
        </p>
      )}
    </div>
  );
}

/* ---------- 3. What a liquidation does ---------- */

function eyebrowFor(o: Outcome, a: Analysis, choice: Choice | null): string {
  if (o.cause === "now") return "If it happened now";
  if (o.cause === "hypothetical") return "If it ever happened";
  if (choice?.kind === "interest" && a.interest) return `After about ${duration(a.interest.years)} of interest`;
  if (!choice) return "If it happened";
  const label = choiceLabel(a, choice);
  return `If ${midSentence(label)}`;
}

/** What the price move or interest costs before the liquidation even starts. */
function leadUp(o: Outcome, a: Analysis): string | null {
  const today = Math.max(0, a.collateralUsd - a.debtUsd);
  const gone = today - o.yoursUsd;
  if (o.cause === "now" || gone < 0.5) return null;
  const what = o.cause === "interest" ? "interest" : "the price move";
  if (a.loop.isLoop) return `Before it happens, ${what} takes your own money from ${money(today)} to ${money(o.yoursUsd)}. That part isn't the liquidation.`;
  const s = sidesOf(o.typical);
  if (o.cause === "interest")
    return `Before it happens, interest grows your loan from ${money(a.debtUsd)} to ${money(s.loanBefore)}. That part isn't the liquidation.`;
  return `Before it happens, the price fall takes your collateral from ${money(a.collateralUsd)} to ${money(s.collateralBefore)}. That part isn't the liquidation.`;
}

function WhatHappens({ o, a, choice }: { o: Outcome; a: Analysis; choice: Choice | null }) {
  const l = o.typical;
  const collAt = collateralUsd(l.before);
  const manyColl = l.before.collateral.length > 1;
  const manyDebt = l.before.debt.length > 1;
  return (
    <Slide eyebrow={eyebrowFor(o, a, choice)} title={`A liquidation would cost about ${money(l.lossUsd)}`}>
      <CollateralSplit total={collAt} stays={collAt - l.seizedUsd} repaid={l.repaidUsd} bonus={l.lossUsd} />
      <Bullets
        items={[
          <>
            A liquidator repays <Strong>{money(l.repaidUsd)}</Strong> of your {l.debtSymbol} loan
            {l.capped ? `, as much as your ${l.collateralSymbol} can cover` : l.closeFactor < 1 ? " (half of it)" : ""}
            {manyDebt ? ". They deal with one loan at a time" : ""}.
          </>,
          <>
            They take <Strong>{money(l.seizedUsd)}</Strong> of your {l.collateralSymbol}
            {manyColl ? ", the collateral with the biggest penalty, since that pays them most" : ""}.
          </>,
          l.hfAfter >= 1 ? (
            <>
              Your health factor {o.cause === "hypothetical" ? "would be" : "goes back up to"}{" "}
              <Strong className={healthTone(l.hfAfter)}>{healthText(l.hfAfter)}</Strong> afterwards, and your position stays open.
            </>
          ) : (
            <>Your health factor is still below 1, so another round could follow.</>
          ),
          ...(a.loop.isLoop ? [<>For a loop, this unwinds part of it for you: the loop gets smaller, and the fee comes out of your own money.</>] : []),
          ...(o.range && o.range.max - o.range.min > 0.01
            ? [
                <>
                  Depending on what the liquidator picks, it could cost {money(o.range.min)} to {money(o.range.max)}. We show the one that pays
                  them most, because that&apos;s what they&apos;ll go for.
                </>,
              ]
            : []),
          ...(o.crash && o.crash.lossUsd > l.lossUsd * 1.01
            ? [<>In a sudden crash, the whole {o.crash.debtSymbol} loan could be repaid at once, costing about {money(o.crash.lossUsd)}.</>]
            : []),
        ]}
      />
    </Slide>
  );
}

/* ---------- 4. The full picture ---------- */

function FullPicture({ o, a }: { o: Outcome; a: Analysis }) {
  const l = o.typical;
  if (a.loop.isLoop) {
    const collBefore = collateralUsd(l.before);
    const collAfter = collBefore - l.seizedUsd;
    const ownBefore = o.yoursUsd;
    const ownAfter = o.keptUsd;
    const levBefore = ownBefore > 0 ? collBefore / ownBefore : 0;
    const levAfter = ownAfter > 0 ? collAfter / ownAfter : 0;
    return (
      <Slide eyebrow="The full picture" title="Your loop gets smaller, at a fee">
        <div className={`${WELL} space-y-4 p-4`}>
          <div>
            <div className="mb-2 flex justify-between text-xs text-ink-muted">
              <span>Your own money when it happens</span>
              <span className="tabular-nums">
                {money(ownBefore)} → <span className="font-semibold text-low">{money(ownAfter)}</span>
              </span>
            </div>
            <SplitBar
              scale={ownBefore}
              segments={[
                { value: ownAfter, tone: "keep" },
                { value: l.lossUsd, tone: "bonus" },
              ]}
            />
            <Legend
              items={[
                { tone: "keep", label: "Still yours", value: money(ownAfter) },
                { tone: "bonus", label: "Fee", value: `${money(l.lossUsd)}, ${pctTidy(ownBefore > 0 ? l.lossUsd / ownBefore : 0)}` },
              ]}
            />
          </div>
          <div>
            <div className="mb-2 flex justify-between text-xs text-ink-muted">
              <span>Size of your loop</span>
              <span className="tabular-nums">
                {money(collBefore)} → {money(collAfter)}
              </span>
            </div>
            <SplitBar
              scale={collBefore}
              segments={[
                { value: collAfter, tone: "loan" },
                { value: l.seizedUsd, tone: "ghost" },
              ]}
            />
            <Legend
              items={[
                { tone: "loan", label: "Loop left", value: `${levAfter.toFixed(levAfter < 10 ? 1 : 0)}x` },
                { tone: "ghost", label: "Unwound", value: `from ${levBefore.toFixed(levBefore < 10 ? 1 : 0)}x` },
              ]}
            />
          </div>
        </div>
        <p className="mt-4 text-[13px] leading-relaxed text-ink-secondary">
          The {l.debtSymbol} you borrowed was used to buy more {l.collateralSymbol}, so it isn&apos;t sitting in your wallet:
          it&apos;s part of your collateral. A liquidation sells some of it back to repay the loan. That&apos;s why the cost is
          measured against your own money: <Strong>{pctTidy(ownBefore > 0 ? l.lossUsd / ownBefore : 0)}</Strong> of it, not
          all of it.
        </p>
        {leadUp(o, a) && <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{leadUp(o, a)}</p>}
      </Slide>
    );
  }
  const g = ledger(l);
  return (
    <Slide eyebrow="The full picture" title="You still own what you borrowed">
      <LedgerView before={g.before} after={g.after} />
      <p className="mt-4 text-[13px] leading-relaxed text-ink-secondary">
        {money(l.seizedUsd)} of {l.collateralSymbol} leaves, but {money(l.repaidUsd)} of that pays off your loan, and the{" "}
        {money(g.before.borrowed)} you borrowed is still yours. The liquidation itself costs <Strong>{money(l.lossUsd)}</Strong>.
      </p>
      {leadUp(o, a) && <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{leadUp(o, a)}</p>}
    </Slide>
  );
}

/* ---------- 5. If it keeps going ---------- */

function KeepsFalling({ pos, a, choice }: { pos: Position; a: Analysis; choice: Choice }) {
  const asset = choice.kind === "asset" ? a.assets.find((t) => t.symbol === choice.symbol) : undefined;
  const up = asset?.lp.direction === "up";
  const at = choice.kind === "market" ? (a.drop ?? 0) * 100 : Math.abs(asset?.lp.change ?? 0) * 100;
  const max = up || (choice.kind === "asset" && isDepeg(choice.symbol)) ? Math.min(300, Math.max(30, Math.ceil(at * 2))) : 90;
  const [v, setV] = useState(Math.min(max, Math.max(1, Math.ceil(at) + 10)));

  const targets = useMemo(() => {
    const t: Record<string, number> = {};
    const lines = [...pos.collateral, ...pos.debt];
    if (choice.kind === "market") {
      for (const l of lines) if (!isStable(l.symbol)) t[l.symbol] = l.price * (1 - v / 100);
    } else if (choice.kind === "asset") {
      const l = lines.find((x) => x.symbol === choice.symbol);
      if (l) t[l.symbol] = l.price * (1 + (up ? v : -v) / 100);
    }
    return t;
  }, [pos, choice, v, up]);

  const walk = useMemo(() => walkPrices(pos, targets, 300), [pos, targets]);
  const before = netWorthUsd(walk.start);
  const still = Math.max(0, netWorthUsd(walk.end));
  const bonuses = walk.totalLossUsd;
  const drop = Math.max(0, before - still - bonuses);
  const subject = choice.kind === "market" ? dropSubject(a.volatile) : choice.kind === "asset" ? choice.symbol : "";
  const verb = subject.includes(" and ") ? (up ? "rise" : "fall") : up ? "rises" : "falls";
  const moved = choice.kind === "asset" ? assetMoveLabel(choice.symbol, up ? "up" : "down", v / 100) : `${subject} ${verb} ${v}%`;
  const noLiq = walk.events.length === 0;
  const hfNoLiq = Object.entries(targets).reduce((p, [s, pr]) => withPrice(p, s, pr), pos);

  return (
    <Slide eyebrow="If it keeps going" title="Even then, it comes off bit by bit">
      <div className={`${WELL} p-4`}>
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-semibold">
            {moved}
          </span>
          <span className="text-ink-muted">from today</span>
        </div>
        <input
          type="range"
          min={1}
          max={max}
          value={v}
          onChange={(e) => setV(Number(e.target.value))}
          aria-label="How far prices move"
          className="mt-3 w-full accent-brand-from"
        />
        {noLiq ? (
          <p className="mt-3 text-sm text-ink-secondary">
            No liquidation yet. Health factor: <span className={healthTone(healthFactor(hfNoLiq))}>{healthText(healthFactor(hfNoLiq))}</span>.
          </p>
        ) : (
          <div className="mt-4">
            <p className="mb-2 text-xs text-ink-muted">
              {a.loop.isLoop ? `Your own money: ${money(before)} today` : `Your collateral minus your loan: ${money(before)} today`}
            </p>
            <SplitBar
              scale={before}
              segments={[
                { value: still, tone: "keep" },
                { value: drop, tone: "ghost" },
                { value: bonuses, tone: "bonus" },
              ]}
            />
            <Legend
              items={[
                { tone: "keep", label: "Left over", value: money(still) },
                { tone: "ghost", label: "Price move (liquidated or not)", value: money(drop) },
                { tone: "bonus", label: `Penalties, ${walk.events.length} round${walk.events.length === 1 ? "" : "s"}`, value: money(bonuses) },
              ]}
            />
          </div>
        )}
      </div>
      <p className="mt-4 text-[13px] leading-relaxed text-ink-secondary">
        Each time the health factor dips below 1, a liquidator repays a slice and the health factor bounces back up. Most of
        what you&apos;d lose here comes from the price move itself, which you&apos;d have lost just by holding.
      </p>
    </Slide>
  );
}

/* ---------- 6. More room ---------- */

function MoreRoom({ pos, a }: { pos: Position; a: Analysis }) {
  const advice = amountToReach(pos, TARGET_HF);
  if (!advice) {
    return (
      <Slide eyebrow="Staying ahead" title="You already have good room">
        <ul className="space-y-2.5">
          <Row
            icon={<EyeIcon className="size-[17px]" />}
            title="Check in now and then"
            body="Prices move and interest adds up. A quick look every week or two goes a long way."
          />
          {a.interest && (
            <Row
              icon={<ClockIcon className="size-[17px]" />}
              title="Watch the interest"
              body={`Your loan costs ${pctTidy(a.borrowRate)} a year and your collateral earns ${pctTidy(a.earnRate)}.`}
            />
          )}
        </ul>
        <DashboardLine />
      </Slide>
    );
  }
  return (
    <Slide eyebrow="Staying ahead" title={`Easy ways to reach a health factor of ${TARGET_HF.toFixed(1)}`}>
      <ul className="space-y-2.5">
        {advice.repay && (
          <Row
            icon={<MinusCircleIcon className="size-[17px]" />}
            title={a.loop.isLoop ? "Unwind a little" : "Repay a little"}
            body={
              <>
                Repaying <Strong>{tokenAmount(advice.repay.tokens)} {advice.repay.symbol}</Strong> (about {money(advice.repay.usd)}) would lift your
                health factor to {TARGET_HF.toFixed(1)}.
              </>
            }
          />
        )}
        {advice.add && (
          <Row
            icon={<PlusCircleIcon className="size-[17px]" />}
            title="Add collateral"
            body={
              <>
                Adding <Strong>{tokenAmount(advice.add.tokens)} {advice.add.symbol}</Strong> (about {money(advice.add.usd)}) would do the same.
              </>
            }
          />
        )}
        {a.loop.isLoop && (
          <Row
            icon={<LinkIcon className="size-[17px]" />}
            title="Loops run close to 1 by design"
            body="That's normal. What matters most is that the loop earns more than the loan costs."
          />
        )}
        <Row
          icon={<EyeIcon className="size-[17px]" />}
          title="Check in now and then"
          body="Prices move and interest adds up. A quick look every week or two goes a long way."
        />
      </ul>
      <DashboardLine />
    </Slide>
  );
}

/** Where to act on the advice above, as a quiet line rather than the window's main button. */
function DashboardLine() {
  return (
    <p className="mt-4 text-[13px] text-ink-secondary">
      Ready to act? You can repay or add collateral on{" "}
      <a
        href={NEVERLAND_DASHBOARD}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-lavender underline decoration-lavender/40 underline-offset-4 hover:decoration-lavender"
      >
        your Neverland dashboard
      </a>
      .
    </p>
  );
}

function NoLoan({ lendingOnly }: { lendingOnly: boolean }) {
  return (
    <Slide eyebrow="Your position" title={lendingOnly ? "Nothing here can be liquidated" : "Add your collateral"}>
      <div className="relative flex flex-col items-center overflow-hidden rounded-panel border border-low/25 bg-gradient-to-b from-low/10 to-transparent px-5 py-10 text-center">
        <ShieldIcon className="size-14 text-low" />
        <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-ink-secondary">
          {lendingOnly
            ? "Liquidation only ever happens to loans. With nothing borrowed, this position is safe at any price."
            : "A loan needs collateral behind it. Tap Change numbers to add what you supplied."}
        </p>
      </div>
    </Slide>
  );
}
