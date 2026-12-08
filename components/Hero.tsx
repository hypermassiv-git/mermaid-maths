function Heart() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="heartbeat inline-block size-4 -translate-y-px align-middle text-[#ff7eb6] drop-shadow-[0_0_6px_rgba(255,126,182,0.6)]"
      fill="currentColor"
      aria-label="love"
      role="img"
    >
      <path d="M12 21s-7.5-4.6-9.6-9.4C.9 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.1 5.4 3.1 1.8-2 3.3-3.1 5.4-3.1 3.6 0 5.7 3.7 4.2 7.1C19.5 16.4 12 21 12 21z" />
    </svg>
  );
}

export function Credit() {
  return (
    <>
      Made with love <Heart /> by{" "}
      <a
        href="https://x.com/hypermassiv"
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-ink underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-white/70"
      >
        Hyper
      </a>
    </>
  );
}

/** The one question the page answers, and the short version of the answer. */
export function Hero() {
  return (
    <div className="mx-auto max-w-3xl text-center font-normal">
      <h1 className="rise text-gradient font-display text-4xl leading-tight tracking-title sm:text-5xl lg:text-6xl">
        Mermaid Maths
      </h1>
      <p className="rise mt-5 text-lg leading-relaxed text-ink-secondary sm:text-xl" style={{ "--d": "120ms" } as React.CSSProperties}>
        If you get liquidated on Neverland, how much would you actually lose?
      </p>
      <p className="rise mt-3 text-sm text-ink-secondary" style={{ "--d": "180ms" } as React.CSSProperties}>
        <Credit />
      </p>
    </div>
  );
}

/** Slim header once results are showing, so the answer sits at the top of the screen. */
export function TopBar({ children, onHome, actions }: { children: React.ReactNode; onHome: () => void; actions?: React.ReactNode }) {
  return (
    // Phones: title and actions share the first row, the address box gets a row of its own.
    // Wider screens: everything on one row.
    <header className="pt-6 sm:flex sm:items-center sm:gap-4 sm:pt-8">
      <div className="flex items-center justify-between gap-2 sm:contents">
        <button
          type="button"
          onClick={onHome}
          aria-label="Mermaid Maths, back to the start"
          className="text-gradient min-w-0 truncate whitespace-nowrap font-display text-xl font-normal tracking-title sm:order-1 sm:text-2xl"
        >
          Mermaid Maths
        </button>
        {actions && <div className="shrink-0 sm:order-3">{actions}</div>}
      </div>
      <div className="mt-3 min-w-0 sm:order-2 sm:ml-auto sm:mt-0 sm:max-w-xl sm:flex-1">{children}</div>
    </header>
  );
}
