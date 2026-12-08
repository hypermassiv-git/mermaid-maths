import type { Sides } from "@/lib/analysis";
import { money } from "@/lib/format";

/**
 * What a liquidation does, in the two numbers a borrower actually watches: their collateral and
 * their loan. Never a single "what's left" figure: that reads as if the collateral shrank to it,
 * when the borrowed tokens are still in the borrower's hands.
 *
 *   Your WMON (worth $933 after the price fall) would drop to $531, and your loan from $700 to $350.
 *   $350 of it pays off your loan and $52.50 is the penalty. The $700 you borrowed stays with you.
 */
export function Breakdown({
  sides,
  penalty,
  collateralName,
  loans,
  collateralToday,
  loanToday,
  borrowedStays,
  loop,
}: {
  sides: Sides;
  penalty: number;
  /** "WMON" for a single collateral token, otherwise "collateral". */
  collateralName: string;
  loans: "loan" | "loans";
  /** Today's values, to explain why the "before" figures differ from what was supplied. */
  collateralToday: number;
  loanToday: number;
  /** "all", "some" (loops excluded) or "none" (every loan is a loop). */
  borrowedStays: "all" | "some" | "none";
  loop?: boolean;
}) {
  const repaid = sides.loanBefore - sides.loanAfter;
  const fell = collateralToday - sides.collateralBefore >= 0.5;
  const grew = sides.loanBefore - loanToday >= 0.5;
  const its = collateralName === "collateral" ? "that collateral" : `that ${collateralName}`;

  // Several loans move for different reasons (one on price, another on interest), so their
  // before/after totals don't read cleanly as one sentence. Say what goes where instead.
  if (loans === "loans") {
    return (
      <>
        {money(repaid)} of your collateral would go to paying off your loans{loop ? ", unwinding part of your loops," : ""} and{" "}
        <span className="font-semibold text-medium">{money(penalty)}</span> is the penalty. The rest of your collateral stays yours.
        {borrowedStays === "all" && <> Everything you borrowed stays with you.</>}
        {borrowedStays === "some" && <> What you borrowed outside your loops stays with you.</>}
      </>
    );
  }

  return (
    <>
      Your {collateralName}
      {fell ? ` (worth ${money(sides.collateralBefore)} after the price fall)` : ` (${money(sides.collateralBefore)})`} would drop to{" "}
      <span className="font-semibold text-ink">{money(sides.collateralAfter)}</span>, and your {loans}{" "}
      {grew ? `(grown to ${money(sides.loanBefore)} with interest) ` : `from ${money(sides.loanBefore)} `}
      to <span className="font-semibold text-ink">{money(sides.loanAfter)}</span>. {money(repaid)} of {its} pays off your {loans}
      {loop ? ", unwinding part of your loop," : ""} and <span className="font-semibold text-medium">{money(penalty)}</span> is the penalty.
      {borrowedStays === "all" && <> The {money(loanToday)} you borrowed stays with you.</>}
    </>
  );
}
