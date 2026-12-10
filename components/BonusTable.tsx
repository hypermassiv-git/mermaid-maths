import { Chevron } from "@/components/Chevron";
import { TokenIcon } from "@/components/TokenIcon";
import type { Market } from "@/lib/data/types";
import { pctTidy } from "@/lib/format";

/** Reference: every asset that can be collateral, with its liquidation threshold and penalty. Collapsed by default. */
export function BonusTable({ markets }: { markets: Market[] }) {
  return (
    <details className="panel group overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-semibold">Liquidation penalty by asset</span>
          <span className="block text-xs text-ink-muted">What a liquidation would cost on each collateral, from live data</span>
        </span>
        <Chevron />
      </summary>
      <div className="space-y-5 px-5 pb-5 sm:px-6 sm:pb-6">
        {markets.map((m) => {
          const rows = m.reserves.filter((r) => r.collateralEnabled && r.liquidationThreshold >= 0.01);
          if (!rows.length) return null;
          const hasEMode = m.eModes.length > 0;
          // Which assets belong to which E-Mode category, for a one-line key under the table.
          const groups = m.eModes
            .map((e) => ({ label: e.label, symbols: rows.filter((r) => r.eModeId === e.id).map((r) => r.symbol) }))
            .filter((g) => g.symbols.length);
          return (
            <div key={m.id}>
              <p className="label">{m.name}</p>
              {/* Same fixed column widths in every market's table, so the columns line up down the list
                  whatever the asset names are. */}
              <table className="mt-2 w-full table-fixed text-sm">
                <colgroup>
                  <col />
                  <col className="w-[5.5rem] sm:w-[9rem]" />
                  <col className="w-[6.5rem] sm:w-[9rem]" />
                  {/* E-Mode gets its own column on wider screens; on phones it folds under the penalty.
                      1px, not 0: Safari treats a zero-width column as auto, which splits the spare width
                      with Asset and leaves an empty strip on the right while names wrap mid-word. */}
                  <col className="w-px sm:w-[9rem]" />
                </colgroup>
                <thead>
                  <tr className="text-left text-xs text-ink-muted">
                    <th className="pb-2 font-semibold">Asset</th>
                    <th className="pb-2 text-right font-semibold">
                      <span className="sm:hidden">Threshold</span>
                      <span className="hidden sm:inline">Liquidation threshold</span>
                    </th>
                    <th className="pb-2 text-right font-semibold">Penalty</th>
                    <th className="hidden pb-2 text-right font-semibold sm:table-cell">{hasEMode ? "In E-Mode" : ""}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {rows.map((r) => {
                    const e = r.eModeId > 0 ? m.eModes.find((x) => x.id === r.eModeId) : undefined;
                    return (
                      <tr key={r.symbol}>
                        <td className="min-w-0 py-2">
                          <span className="flex min-w-0 items-center gap-2" title={r.symbol}>
                            <span className="shrink-0">
                              <TokenIcon symbol={r.symbol} size={20} />
                            </span>
                            <span className="min-w-0 font-semibold leading-snug [overflow-wrap:anywhere]">{r.symbol}</span>
                          </span>
                        </td>
                        <td className="py-2 text-right tabular-nums text-ink-secondary">{pctTidy(r.liquidationThreshold)}</td>
                        <td className="py-2 text-right tabular-nums">
                          <span className="font-semibold text-medium">{pctTidy(r.liquidationBonus)}</span>
                          {e && <span className="block text-[11px] text-ink-muted sm:hidden">{pctTidy(e.liquidationBonus)} in E-Mode</span>}
                        </td>
                        <td className="hidden py-2 text-right tabular-nums sm:table-cell" title={e ? `${e.label} E-Mode` : undefined}>
                          {e ? <span className="font-semibold text-ink-secondary">{pctTidy(e.liquidationBonus)}</span> : hasEMode ? <span className="text-ink-muted">-</span> : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {groups.length > 0 && (
                <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
                  E-Mode:{" "}
                  {groups.map((g, i) => (
                    <span key={g.label}>
                      {i > 0 && "; "}
                      {g.label} ({g.symbols.join(", ")})
                    </span>
                  ))}
                  .
                </p>
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
}
