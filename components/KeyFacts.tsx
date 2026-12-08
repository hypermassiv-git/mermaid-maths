import { MinusCircleIcon, ShieldIcon } from "@/components/visuals";
import type { Market } from "@/lib/data/types";
import { pctTidy } from "@/lib/format";

/** The bonus range across every asset that can be collateral, from live data. */
function bonusRange(markets: Market[]): [number, number] | null {
  const bonuses = markets.flatMap((m) => [
    ...m.reserves.filter((r) => r.collateralEnabled && r.liquidationThreshold >= 0.01 && r.liquidationBonus > 0).map((r) => r.liquidationBonus),
    ...m.eModes.map((e) => e.liquidationBonus).filter((b) => b > 0),
  ]);
  return bonuses.length ? [Math.min(...bonuses), Math.max(...bonuses)] : null;
}

/** Three things to know about liquidation on Neverland, one line each. */
export function KeyFacts({ markets, onLearn }: { markets: Market[] | null; onLearn: () => void }) {
  const range = markets ? bonusRange(markets) : null;
  const facts = [
    {
      icon: <MinusCircleIcon className="size-5" />,
      title: "Only part of your loan is repaid",
      body: "Up to half of one loan at a time, by someone else.",
    },
    {
      icon: <span className="text-sm font-semibold">%</span>,
      title: range ? `You pay a ${pctTidy(range[0])} to ${pctTidy(range[1])} penalty` : "You pay a small penalty",
      body: "On the part that's repaid, depending on the asset. That's the real cost.",
    },
    {
      icon: <ShieldIcon className="size-5" />,
      title: "Your position stays open",
      body: "The rest of your collateral stays yours, and so does what you borrowed.",
    },
  ];
  return (
    <section aria-labelledby="facts-title">
      <h2 id="facts-title" className="label px-1">
        3 things to know
      </h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {facts.map((f, i) => (
          // Same tile as Wisdom of the Wind's "How it works" steps.
          <li key={f.title} className="panel flex items-start gap-3 p-4 text-left sm:flex-col sm:gap-3 sm:p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-lavender/[0.14] text-lavender">{f.icon}</span>
            <span>
              <span className="text-xs font-semibold tabular-nums text-ink-muted">Fact {i + 1}</span>
              <span className="mt-0.5 block font-semibold">{f.title}</span>
              <span className="mt-0.5 block text-sm leading-relaxed text-ink-secondary">{f.body}</span>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn-ghost mt-3 h-11 w-full justify-center font-semibold" onClick={onLearn}>
        New to liquidation? Learn the basics (1 min) <span aria-hidden>→</span>
      </button>
    </section>
  );
}
