/** Small visual pieces shared by the explainer and the position cards. */
import { healthText } from "@/lib/format";

export type Tone = "keep" | "loan" | "repaid" | "bonus" | "gone" | "ghost";

const FILL: Record<Tone, string> = {
  keep: "bg-low/80",
  loan: "bg-violet-strong/80",
  repaid: "bg-[repeating-linear-gradient(135deg,rgba(177,110,255,0.55)_0_6px,rgba(177,110,255,0.3)_6px_12px)]",
  bonus: "bg-medium/90",
  gone: "bg-high/80",
  ghost: "bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.12)_0_6px,rgba(255,255,255,0.04)_6px_12px)]",
};

export const DOT: Record<Tone, string> = {
  keep: "bg-low",
  loan: "bg-violet-strong",
  repaid: "bg-violet-strong/60",
  bonus: "bg-medium",
  gone: "bg-high",
  ghost: "bg-white/25",
};

export interface Segment {
  value: number;
  tone: Tone;
  label?: string;
}

/**
 * A bar split into labelled pieces. `scale` is the value that fills the full width, so several
 * bars can share one scale and be compared by length.
 */
export function SplitBar({ segments, scale, height = "h-7" }: { segments: Segment[]; scale?: number; height?: string }) {
  const total = scale ?? segments.reduce((a, s) => a + Math.max(0, s.value), 0);
  return (
    <div className={`flex ${height} w-full overflow-hidden rounded-full bg-white/[0.06]`} aria-hidden>
      {segments.map((s, i) => (
        <div
          key={i}
          className={`${FILL[s.tone]} h-full shrink-0 transition-[width] duration-500 ease-out motion-reduce:transition-none ${i > 0 ? "border-l-2 border-night-deep/60" : ""}`}
          style={{ width: `${total > 0 ? (Math.max(0, s.value) / total) * 100 : 0}%` }}
        />
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { tone: Tone; label: string; value?: string }[] }) {
  return (
    <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          <span className={`size-2.5 rounded-full ${DOT[it.tone]}`} aria-hidden />
          <span>
            {it.label}
            {it.value && <span className="ml-1 font-semibold tabular-nums text-ink">{it.value}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Where the health factor sits: below 1 is liquidation, 1 to 1.5 is close, above is comfortable. */
const MIN = 0.6;
const MAX = 3;
const at = (hf: number) => ((Math.min(MAX, Math.max(MIN, hf)) - MIN) / (MAX - MIN)) * 100;

export function HealthMeter({ hf, showLabels = true }: { hf: number; showLabels?: boolean }) {
  const finite = Number.isFinite(hf);
  const pos = finite ? at(hf) : 100;
  return (
    <div>
      <div className="relative h-3 w-full rounded-full" aria-hidden>
        <div className="absolute inset-0 flex overflow-hidden rounded-full">
          <div className="bg-high/70" style={{ width: `${at(1)}%` }} />
          <div className="bg-medium/60" style={{ width: `${at(1.5) - at(1)}%` }} />
          <div className="flex-1 bg-low/60" />
        </div>
        <div
          className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-night-deep bg-ink shadow-[0_0_12px_rgba(255,255,255,0.6)] transition-[left] duration-500 ease-out motion-reduce:transition-none"
          style={{ left: `${pos}%` }}
        />
      </div>
      {showLabels && (
        <div className="relative mt-2 h-4 text-[11px] text-ink-muted" aria-hidden>
          <span className="absolute -translate-x-1/2" style={{ left: `${at(1)}%` }}>
            1.0
          </span>
          <span className="absolute -translate-x-1/2" style={{ left: `${at(1.5)}%` }}>
            1.5
          </span>
          <span className="absolute right-0">3+</span>
        </div>
      )}
      <span className="sr-only">Health factor {finite ? healthText(hf) : "infinite, no debt"}</span>
    </div>
  );
}

export function TrendDownIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 7l6 6 4-4 8 8" />
      <path d="M21 11v6h-6" />
    </svg>
  );
}

export function ClockIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function ShieldIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function Svg({ className = "size-5", children }: { className?: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

export const ArrowLeftIcon = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Svg>
);
export const PencilIcon = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" />
    <path d="m13.5 6.5 4 4" />
  </Svg>
);
export const MinusCircleIcon = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M8 12h8" />
  </Svg>
);
export const PlusCircleIcon = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v8M8 12h8" />
  </Svg>
);
export const EyeIcon = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);
export const CloseIcon = ({ className = "size-4" }: { className?: string }) => (
  <Svg className={className}>
    <path d="M7 7l10 10M17 7 7 17" />
  </Svg>
);

export function LinkIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </svg>
  );
}
