"use client";

import { useMemo, useState } from "react";
import { PILL, TokenPicker } from "@/components/TokenPicker";
import { HealthMeter, ShieldIcon } from "@/components/visuals";
import { analyze, sidesOf } from "@/lib/analysis";
import type { Market } from "@/lib/data/types";
import { farInterestText, nearestTrigger, safeAtZeroText } from "@/lib/describe";
import { Breakdown } from "@/components/Breakdown";
import { borrowOptions, collateralOptions, draftToUserMarket, parseAmount } from "@/lib/draft";
import { familyName } from "@/lib/families";
import { healthText, healthTone, money } from "@/lib/format";
import { userMarketToPosition } from "@/lib/position";
import { type QuickInput, quickDefaults, quickDraft } from "@/lib/quick";

/**
 * No wallet needed: one sentence with the amounts inside it, and the answer right underneath,
 * updating as you type. Main pool, today's prices.
 */
export function QuickEstimate({ market, onOpen }: { market: Market; onOpen: (q: QuickInput) => void }) {
  const defaults = useMemo(() => quickDefaults(market), [market]);
  const [coll, setColl] = useState(defaults.collateral);
  const [debt, setDebt] = useState(defaults.borrowed);
  const [collUsd, setCollUsd] = useState(String(defaults.collateralUsd));
  const [debtUsd, setDebtUsd] = useState(String(defaults.borrowedUsd));

  const q: QuickInput = { collateral: coll, collateralUsd: parseAmount(collUsd), borrowed: debt, borrowedUsd: parseAmount(debtUsd) };
  const a = useMemo(
    () => analyze(userMarketToPosition(draftToUserMarket(quickDraft(market, q)), market)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [market, coll, debt, collUsd, debtUsd],
  );
  const ready = a.collateralUsd > 0 && a.debtUsd > 0;
  const o = a.outcome;

  return (
    <section aria-labelledby="quick-title" className="panel p-5 sm:p-6">
      <div className="label">Try a quick estimate</div>
      <h2 id="quick-title" className="sr-only">
        Quick estimate
      </h2>

      <div className="mt-3 text-lg font-semibold leading-[3rem] sm:text-xl">
        If I supplied <Money value={collUsd} onChange={setCollUsd} label="Collateral in dollars" /> of{" "}
        <TokenPicker value={coll} onChange={setColl} options={collateralOptions(market).map((r) => r.symbol)} label="Collateral token" /> and borrowed{" "}
        <Money value={debtUsd} onChange={setDebtUsd} label="Loan in dollars" /> of{" "}
        <TokenPicker value={debt} onChange={setDebt} options={borrowOptions(market).map((r) => r.symbol)} label="Borrowed token" />
      </div>

      <div className="mt-5 rounded-panel bg-white/[0.03] ring-1 ring-white/10 p-4 sm:p-5" aria-live="polite">
        {!ready ? (
          <p className="text-sm text-ink-secondary">Enter what you put in and what you borrowed.</p>
        ) : (
          <>
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold text-ink-secondary">Health factor</span>
              <span className={`text-sm font-semibold tabular-nums ${healthTone(a.hf)}`}>{healthText(a.hf)}</span>
            </div>
            <HealthMeter hf={a.hf} />
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-muted">Liquidation starts if</dt>
                <dd className="mt-0.5 font-semibold">{nearestTrigger(a)}</dd>
                {!a.choice && a.hf >= 1 && (safeAtZeroText(a) || farInterestText(a)) && (
                  <dd className="mt-1 text-[12px] text-low">{safeAtZeroText(a) ?? farInterestText(a)}</dd>
                )}
                {a.family && a.hf >= 1 && a.choice && (
                  <dd className="mt-1 flex items-center gap-1.5 text-[12px] text-low">
                    <ShieldIcon className="size-3.5" /> Unlikely: both are {familyName(a.family)}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{o?.cause === "hypothetical" ? "If it ever happened, about" : "It would cost about"}</dt>
                <dd className="mt-0.5 font-semibold text-medium">{o ? money(o.typical.lossUsd) : "-"}</dd>
              </div>
            </dl>
            {o && (
              <p className="mt-3 border-t border-white/10 pt-3 text-[13px] leading-relaxed text-ink-secondary">
                <Breakdown
                  sides={sidesOf(o.typical)}
                  penalty={o.typical.lossUsd}
                  collateralName={coll}
                  loans="loan"
                  collateralToday={a.collateralUsd}
                  loanToday={a.debtUsd}
                  borrowedStays={a.loop.isLoop ? "none" : "all"}
                  loop={a.loop.isLoop}
                />
              </p>
            )}
          </>
        )}
      </div>

      <button type="button" className="btn-ghost mt-4 h-11 w-full justify-center font-semibold" onClick={() => onOpen(q)} disabled={!ready}>
        Walk me through these numbers <span aria-hidden>→</span>
      </button>
    </section>
  );
}

/**
 * An amount pill that hugs its number, with the same 12px either side as the token pickers. An
 * invisible copy of the text sets the width; the input sits on top of it.
 */
function Money({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className={`${PILL} cursor-text px-3 focus-within:ring-2 focus-within:ring-violet-strong`}>
      <span className="text-ink-muted">$</span>
      <span className="inline-grid max-w-[12ch] pl-0.5">
        <span className="invisible col-start-1 row-start-1 overflow-hidden whitespace-pre font-semibold tabular-nums" aria-hidden>
          {value || "0"}
        </span>
        <input
          inputMode="decimal"
          autoComplete="off"
          // Without this the field's default width (about 20 characters) sets the pill's size.
          size={1}
          aria-label={label}
          value={value}
          placeholder="0"
          onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ""))}
          className="col-start-1 row-start-1 w-full min-w-0 bg-transparent font-semibold tabular-nums outline-none placeholder:text-ink-muted"
        />
      </span>
    </label>
  );
}
