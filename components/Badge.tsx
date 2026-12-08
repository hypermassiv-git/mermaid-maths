import type { ReactNode } from "react";

/**
 * Small status pill, shared with Wisdom of the Wind (its RiskBadge recipe): sentence case, a soft
 * tinted fill and a matching ring. Tone carries meaning: low = good, medium = caution, high = danger.
 */
const TONES = {
  neutral: "text-ink-secondary bg-white/[0.06] ring-white/10",
  violet: "text-lavender bg-violet/15 ring-violet/30",
  low: "text-low bg-low/10 ring-low/25",
  medium: "text-medium bg-medium/10 ring-medium/25",
  high: "text-high bg-high/10 ring-high/25",
} as const;

export type BadgeTone = keyof typeof TONES;

export function Badge({ tone = "neutral", className = "", children }: { tone?: BadgeTone; className?: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
