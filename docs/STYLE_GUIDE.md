# Style guide

These values were measured from app.neverland.money's computed styles. They live as tokens in
`app/globals.css` (`@theme` block plus `.panel`, `.btn-primary`, `.btn-ghost`, `.label` and `.skeleton`).
Components only use those tokens, so the whole look can be changed in one place.

## Mood
The app has only a dark theme: deep purple gradients, frosted cards, soft violet glows and rounded shapes.

## Color
| Role | Value |
|---|---|
| Page background | `#12002C` base (`--color-night-deep`) under `linear-gradient(116deg, #2E0958, #10002C 50%, #200041)` plus violet radial glows, on a fixed `body::before` layer |
| Card | `linear-gradient(180deg, #370F64, #2A0B51)` |
| Text: primary / secondary / muted | `#FFFFFF` / `#D4CEDC` / `#A194B3` |
| Section label | `rgba(178,189,224,.9)` |
| Primary button | `#C757D8 → #9A00B2`; hover `#CF6EDD → #B500D1`; pressed `#9125A1 → #9A00B2` |
| Accent violet | `#9A5CFF` / `#B16EFF` |
| Lavender (title gradient, highlights) | `#E5CDFE` |
| Risk levels: Low / Medium / High | `#34D399` / `#F4B256` / `#FB7185` |
| Rewards | sky-200 `#BAE6FD` |
| Dividers | list rows `divide-white/5`, section breaks `border-white/10` |

## Type
- **Quicksand** (Google Fonts) for all interface text. Body text is 16/24 and numbers use tabular figures.
- **Card and panel titles:** `text-lg font-semibold tracking-[0.02em]`.
- **Cinzel** for the page title only, with 0.06em letter-spacing.
- **Section labels (`.label`):** 0.68rem, weight 600, uppercase, 0.18em letter-spacing.
- **Weights:** the body is set to 600, and the hero is wrapped in `font-normal` so the title, tagline and "Made with love" line keep their lighter weights. Use `font-semibold` for emphasis and hero numbers; never `font-bold`. `.btn-primary` is 700 and `.btn-ghost` is 600.

## Shape and depth
- **Corner radii:** cards 28px, inner panels 16px, chips, pills and buttons fully round (`rounded-full`).
- **Padding:** panels `p-5 sm:p-6`; empty and error states `p-8`.
- **Inner wells:** `rounded-panel bg-white/[0.03] ring-1 ring-white/10` (the `WELL` constant in `components/steps.tsx`).
- **Small buttons:** hover fill `hover:bg-white/5`.
- **Card shadow:** `0 26px 56px -42px rgba(3,7,18,.78), 0 0 84px -60px rgba(177,110,255,.12)` plus a 1px inner top highlight.
- **Frosted glass:** `backdrop-filter: blur(26px) saturate(132%)`.

## Motion
- Transitions are 150–200ms.
- Loading skeletons use a shimmer animation, which is turned off when the user prefers reduced motion.
- The hero entry (`.rise`), the bubbles, `glow-pulse`, the heartbeat and `.modal-in` only animate under `prefers-reduced-motion: no-preference`.

## Family and signature motifs
Mermaid Maths, Wisdom of the Wind and Hook's Nook are one family by Hyper. **Wisdom of the Wind is canonical:** when the guides disagree, its code and guide win. The motif is the only place the apps differ visually.

- **Motif contract:** a fixed layer (`aria-hidden pointer-events-none fixed inset-0 -z-10 overflow-hidden`) rendered from `app/page.tsx`, so it shows on landing and results. Positions come from deterministic arrays, animation is CSS only, and the shared `glow-pulse` blob sits near the top. Use roughly 12 to 16 elements on slow cycles; under reduced motion they stay visible but still, at about 0.45 to 0.55 opacity.
- **This app's motif:** rising bubbles (`components/Bubbles.tsx`: 12 bubbles, 15–30s cycles; when still they rest spread down the page at 0.55 opacity). Wisdom of the Wind has wind motes and Hook's Nook has gold four-point glints.
- **Badge:** `components/Badge.tsx`. Sentence case, `rounded-full px-2.5 py-1 text-xs font-semibold ring-1`, tones neutral, violet, low, medium and high.
- **Notice:** `components/Notice.tsx`. A yellow strip for warnings, with an optional action such as "Try again".
- **Status row:** "Checked at 3:45 PM" (`clockTime()` in `lib/format.ts`) with a ghost "↻ Refresh" button. A refresh lasts at least 600 ms, and results dim to `opacity-50` while refreshing.
- **Hero rhythm:** `pt-20 sm:pt-28`, a `max-w-3xl` column, subtitle `text-lg leading-relaxed text-ink-secondary sm:text-xl`, credit `mt-3`, stagger delays 0, 120, 180, 240 and 360 ms. The entry control sits on a pulsing glow.
- **Pop-ups:** `components/ModalShell.tsx`. A bottom sheet on phones and a centred card from `sm` up, backdrop `bg-black/60 backdrop-blur-sm`. The shared `.modal-in` animation (0.22s, only under no-preference reduced motion) plays on open only. Height: walkthrough pop-ups with steps (Mermaid Maths' `ModalShell`) keep a fixed height, so the shell never resizes between steps. Single-purpose pop-ups (Wisdom of the Wind's `ShareModal`) size to their content up to a max height and may grow slightly as their steps reveal content. Never transform or move the whole pop-up after it opens; only the content inside changes.
- **Glyphs:** "…" not "...", "→" forward, "↗" external, "↻" refresh, "−" (U+2212, not a hyphen) for negatives, which `usd()` and `money()` in `lib/format.ts` print.
- **Formats:** money uses `money()` in `lib/format.ts`: cents below $100 (dropped when .00) and whole dollars at $100 and above. Times read "Checked at 3:45 PM". Metadata titles follow "Name: Sentence-case tagline".
- **Brand assets:** `lib/brand.tsx` is identical in all three apps and draws the favicon, apple icon and the 1200x630 link-preview image (Cinzel gradient title, tagline, domain, motif decorations). Each app only picks its motif; this one uses `"bubbles"`. Theme colour is `#12002c`.

## Kept independent on purpose
We don't use the Neverland name or wordmark, the Nadette mascot, the moon or other illustrations, the floating sidebar rail, themed names ("Pixie Dust", "Captain's Ledger"), or Cinzel *Decorative*. This keeps the tool from being mistaken for an official Neverland page.
