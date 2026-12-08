"use client";

import { CloseIcon } from "@/components/visuals";
import { healthText, healthTone, shortAddress } from "@/lib/format";
import type { RecentWallet } from "@/lib/recent";

/** Wallets checked before on this device, as small chips: one tap to check again. */
export function RecentWallets({
  wallets,
  onPick,
  onRemove,
}: {
  wallets: RecentWallet[];
  onPick: (address: string) => void;
  onRemove: (address: string) => void;
}) {
  if (!wallets.length) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2" aria-label="Recent wallets">
      <span className="text-xs text-ink-muted">Check again:</span>
      {wallets.map((w) => (
        <span key={w.address} className="flex items-center rounded-full bg-white/[0.06] ring-1 ring-white/10">
          <button
            type="button"
            onClick={() => onPick(w.address)}
            className="flex items-center gap-2 rounded-l-full py-1.5 pl-3 pr-1 text-xs transition-colors hover:bg-white/5"
          >
            <span className="font-mono">{shortAddress(w.address)}</span>
            {w.hf !== null && <span className={`font-semibold tabular-nums ${healthTone(w.hf)}`}>{healthText(w.hf)}</span>}
          </button>
          <button
            type="button"
            onClick={() => onRemove(w.address)}
            aria-label={`Forget ${shortAddress(w.address)} on this device`}
            className="flex size-7 items-center justify-center rounded-r-full text-ink-muted transition-colors hover:bg-white/5 hover:text-ink"
          >
            <CloseIcon className="size-3" />
          </button>
        </span>
      ))}
    </div>
  );
}
