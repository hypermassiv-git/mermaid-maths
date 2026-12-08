export function Disclaimer() {
  return (
    <footer className="mx-auto mt-12 max-w-3xl px-4 pb-10 text-center text-xs leading-relaxed text-ink-muted">
      <p>
        Not financial advice. This is an independent tool and is not affiliated with or endorsed by Neverland. It only
        reads public on-chain data and never asks you to connect a wallet, sign a message or send a transaction. The
        figures are estimates from live oracle prices: a real liquidation happens at whatever prices exist at that
        moment, and the liquidator chooses which collateral to take.
      </p>
    </footer>
  );
}
