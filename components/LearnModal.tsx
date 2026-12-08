"use client";

import { useState } from "react";
import { ModalShell } from "@/components/ModalShell";
import { Bullets, CollateralSplit, Comparison, LedgerView, Row, Slide, Strong, TokenStack } from "@/components/steps";
import { ArrowLeftIcon, ClockIcon, HealthMeter, LinkIcon, ShieldIcon, TrendDownIcon } from "@/components/visuals";

/**
 * How liquidation works, with one example the whole way through: $1,000 of MON backing a $600
 * loan (75% threshold, 15% penalty). MON falls 20% to $800, which puts the health factor at
 * 0.75 × 800 / 600 = 1.00. A liquidator repays $300 and takes $345 of MON. Left: $455 of MON,
 * a $300 loan (health factor 1.14), and the $600 that was borrowed is still the borrower's.
 */
export function LearnModal({ onClose, onDone, doneLabel }: { onClose: () => void; onDone: () => void; doneLabel: string }) {
  const [step, setStep] = useState(0);
  const slides = [<Basics key="1" />, <Myth key="2" />, <WhatHappens key="3" />, <FullPicture key="4" />, <Causes key="5" />];
  const last = step === slides.length - 1;

  return (
    <ModalShell
      title="Liquidation basics"
      description={`Step ${step + 1} of ${slides.length}`}
      onClose={onClose}
      dots={{ count: slides.length, at: step }}
      footer={
        <>
          {step > 0 ? (
            <button type="button" className="btn-ghost h-12 px-5" onClick={() => setStep(step - 1)} aria-label="Back">
              <ArrowLeftIcon />
            </button>
          ) : (
            <button type="button" className="btn-ghost h-12 px-5 font-semibold" onClick={onClose}>
              Later
            </button>
          )}
          {last ? (
            <button type="button" className="btn-primary h-12 flex-1" onClick={onDone}>
              {doneLabel}
            </button>
          ) : (
            <button type="button" className="btn-primary h-12 flex-1" onClick={() => setStep(step + 1)}>
              Next <span aria-hidden>→</span>
            </button>
          )}
        </>
      }
    >
      {slides[step]}
    </ModalShell>
  );
}

function Basics() {
  return (
    <Slide eyebrow="The basics" title="You put in collateral and borrow against it">
      <div className="relative overflow-hidden rounded-panel border border-violet/25 bg-gradient-to-b from-violet/10 to-transparent px-5 py-6">
        <div className="pointer-events-none absolute left-1/2 top-4 h-32 w-48 -translate-x-1/2 rounded-full bg-violet/25 blur-3xl" aria-hidden />
        <div className="relative grid grid-cols-2 gap-4">
          <div>
            <TokenStack symbols={["WMON"]} />
            <p className="mt-3 text-xs font-semibold text-ink-muted">Collateral</p>
            <p className="text-2xl font-semibold">$1,000 of MON</p>
          </div>
          <div>
            <TokenStack symbols={["USDC"]} />
            <p className="mt-3 text-xs font-semibold text-ink-muted">Loan</p>
            <p className="text-2xl font-semibold">$600 of USDC</p>
          </div>
        </div>
        <div className="relative mt-6">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-sm font-semibold text-ink-secondary">Health factor</span>
            <span className="text-sm font-semibold text-medium">1.25</span>
          </div>
          <HealthMeter hf={1.25} />
        </div>
      </div>
      <p className="mt-4 text-[14px] leading-relaxed text-ink-secondary">
        The health factor shows how safe your loan is. While it stays above 1, nobody can touch your position.
      </p>
    </Slide>
  );
}

function Myth() {
  return (
    <Slide eyebrow="The big myth" title="Getting liquidated doesn't mean losing everything">
      <p className="-mt-1 mb-4 text-[14px] leading-relaxed text-ink-secondary">
        Say MON falls 20%, so <Strong>$800</Strong> of MON is backing your <Strong>$600</Strong> loan, and you get liquidated.
      </p>
      <Comparison collateral={800} repaid={300} penalty={45} borrowed={600} penaltyPct="15%" asset="MON" />
    </Slide>
  );
}

function WhatHappens() {
  return (
    <Slide eyebrow="What actually happens" title="Someone repays half your loan for you">
      <CollateralSplit total={800} stays={455} repaid={300} bonus={45} />
      <Bullets
        items={[
          <>A liquidator pays back <Strong>$300</Strong> of your loan.</>,
          <>In return they take <Strong>$345</Strong> of your MON: the $300 plus a 15% liquidation penalty.</>,
          <>Your loan is now $300 and your health factor is back up at 1.14. Your position stays open.</>,
        ]}
      />
    </Slide>
  );
}

function FullPicture() {
  return (
    <Slide eyebrow="The full picture" title="You still own what you borrowed">
      <LedgerView
        before={{ collateral: 800, borrowed: 600, loan: 600, total: 800 }}
        after={{ collateral: 455, borrowed: 600, loan: 300, total: 755 }}
      />
      <p className="mt-4 text-[13px] leading-relaxed text-ink-secondary">
        It&apos;s easy to look at the $345 of MON that left and count it all as lost. But $300 of it paid off your loan,
        and the $600 you borrowed never left your hands. The liquidation itself cost <Strong>$45</Strong>.
      </p>
    </Slide>
  );
}

function Causes() {
  return (
    <Slide eyebrow="What causes it" title="Two things can push the health factor below 1">
      <ul className="space-y-2.5">
        <Row
          icon={<TrendDownIcon className="size-[17px]" />}
          title="Prices move"
          body="Your collateral loses value, or something you borrowed gains value."
        />
        <Row
          icon={<ClockIcon className="size-[17px]" />}
          title="Interest builds up"
          body="Your loan grows a little every second. If it grows faster than your collateral earns, the health factor slowly drifts down, even when prices stay still."
        />
        <Row
          tone="green"
          icon={<ShieldIcon className="size-[17px]" />}
          title="Pairs that move together are safer"
          body="Borrowing a stablecoin against stablecoins, or MON against MON staking tokens: a market swing moves both sides at once."
        />
        <Row
          icon={<LinkIcon className="size-[17px]" />}
          title="Looping? It unwinds part of your loop"
          body="If you borrowed to buy more of the same collateral, a liquidation repays part of that loan with your collateral, at a fee. The cost is best measured against your own money."
        />
      </ul>
    </Slide>
  );
}
