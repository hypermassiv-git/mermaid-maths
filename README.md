# Mermaid Maths

Answers one question: **if I get liquidated on Neverland, how much would I lose?**

Many people expect a lending liquidation to work like a perps liquidation, where everything is gone. On Neverland (an Aave V3.0 fork on Monad) a liquidator repays part of your loan and takes collateral worth that amount plus a bonus. The bonus is the cost; the rest stays yours.

Paste a wallet to load real positions from every market, or enter a position by hand. Read-only: it never asks you to connect a wallet, sign a message or send a transaction.

## The math (`lib/engine/liquidation.ts`)

- Health factor = Σ(collateral × liquidation threshold) / debt. Liquidation is possible below 1.
- Liquidation price of an asset: the price where the health factor hits 1 with everything else held still.
- One liquidation (Aave V3.0 rules, every Pool reports `POOL_REVISION` 2): up to 50% of one debt asset is repaid, or 100% below HF 0.95. Seized collateral = repaid × (1 + bonus), capped by the balance.
- Loss = repaid × bonus. Net worth before C − D, after (C − R(1+b)) − (D − R) = C − D − R × b.
- Liquidators pick the pairing that pays them most, so the calculator assumes that pairing.
- E-Mode: assets in the user's category use the category's threshold and bonus.
- Each isolated market is its own position; health factors are never blended.
- "What if it keeps falling" walks the price in small steps and liquidates whenever the health factor dips below 1, splitting the loss into the price move itself and bonuses paid.

## Run it

```bash
npm install
npm run dev
```

With no setup it serves sample data. Addresses ending in `0000` have no positions and ones ending in `dead` have a market fail to load. For real data, copy `.env.example` to `.env.local` and set `DATA_MODE=live` (and optionally `MONAD_RPC_URL`).

## Checks

```bash
npm run lint        # type check
npm test            # unit tests (math, formatting)
npm run check:live  # reads real wallets and checks our health factor matches the Pool's
npm run build
```

## Deploy

Vercel, framework Next.js. Set `DATA_MODE=live` and optionally `MONAD_RPC_URL` (server-side only, never `NEXT_PUBLIC_`).

Not affiliated with or endorsed by Neverland. Styling follows Wisdom of the Wind, see `docs/STYLE_GUIDE.md`.
