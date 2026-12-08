"use client";

import { useEffect, useRef, useState } from "react";
import { addressState } from "@/lib/addressState";

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const ADDRESS_LENGTH = 42;

export function isWalletAddress(value: string): boolean {
  return ADDRESS_RE.test(value.trim());
}

const BAD_ADDRESS = "That doesn't look like a wallet address. It should start with 0x and be 42 characters long.";

export function AddressForm({
  initial,
  busy,
  onSubmit,
  compact = false,
}: {
  initial: string;
  busy: boolean;
  onSubmit: (address: string) => void;
  /** Slim version for the top bar once results are showing. */
  compact?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let coarse = false;
    try {
      coarse = window.matchMedia("(pointer: coarse)").matches;
    } catch {
      coarse = false;
    }
    // With a keyboard, the box is ready to paste into the moment the page opens.
    if (!compact && !coarse) inputRef.current?.focus({ preventScroll: true });
  }, [compact]);

  function submit(next: string) {
    const v = next.trim();
    if (!isWalletAddress(v)) {
      setError(BAD_ADDRESS);
      return;
    }
    setError(null);
    onSubmit(v);
  }

  async function paste() {
    let text: string;
    try {
      text = (await navigator.clipboard.readText()).trim();
    } catch {
      setError("Your browser didn't allow pasting. Paste into the box instead.");
      inputRef.current?.focus();
      return;
    }
    // Only an address goes into the box: whatever else is on the clipboard stays private.
    if (!isWalletAddress(text)) {
      setError("Your clipboard doesn't have a wallet address in it. Copy your address and try again, or type it in.");
      return;
    }
    setValue(text);
    setError(null);
  }


  const state = addressState(value);

  if (compact) {
    return (
      <form
        className="w-full"
        onSubmit={(e) => {
          e.preventDefault();
          submit(value);
        }}
      >
        <label htmlFor="address" className="sr-only">
          Wallet address
        </label>
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              id="address"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="0x…"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "address-error" : undefined}
              className="h-11 w-full rounded-full bg-black/20 pl-5 pr-20 font-mono text-base font-normal text-ink ring-1 ring-white/10 placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-strong sm:text-sm sm:font-light"
            />
            <button
              type="button"
              onClick={paste}
              className="absolute right-1.5 top-1/2 h-8 -translate-y-1/2 rounded-full px-3.5 text-sm font-semibold text-lavender transition-colors hover:bg-white/5"
            >
              Paste
            </button>
          </div>
          <button type="submit" className="btn-primary h-11 px-5 text-sm" disabled={busy}>
            {busy ? "Checking…" : "Check"}
          </button>
        </div>
        {error && (
          <p id="address-error" role="alert" className="mt-3 text-sm text-high">
            {error}
          </p>
        )}
      </form>
    );
  }

  const typed = value.trim().length;

  const ring =
    error || state === "invalid"
      ? "ring-2 ring-medium/60"
      : state === "valid"
        ? "ring-2 ring-low/55 shadow-[0_0_36px_-6px_rgba(52,211,153,0.45)]"
        : "ring-1 ring-white/12 focus-within:ring-2 focus-within:ring-lavender/45 focus-within:shadow-[0_0_40px_-6px_rgba(177,110,255,0.55)]";

  return (
    // A soft, still glow behind the address box so it's where the eye lands.
    <div className="rise relative w-full" style={{ "--d": "240ms" } as React.CSSProperties}>
      <div className="pointer-events-none absolute -inset-y-6 inset-x-0 -z-10 rounded-[48px] sm:-inset-x-6 bg-violet/35 blur-3xl glow-pulse motion-reduce:opacity-70" aria-hidden />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(value);
        }}
      >
        <label htmlFor="address" className="sr-only">
          Wallet address
        </label>

        <div
          className={`flex h-16 items-center gap-2 rounded-full bg-gradient-to-b from-surface-top to-surface pl-5 pr-2 transition-[box-shadow] duration-300 sm:h-[72px] sm:pl-6 ${ring}`}
          onClick={() => inputRef.current?.focus()}
        >
          <WalletIcon className={`size-5 shrink-0 transition-colors ${state === "valid" ? "text-low" : "text-lavender/80"}`} />
          <input
            ref={inputRef}
            id="address"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="search"
            placeholder="Paste your wallet address"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            aria-invalid={error || state === "invalid" ? true : undefined}
            aria-describedby="address-status"
            className="h-full min-w-0 flex-1 bg-transparent font-mono text-base font-normal text-ink sm:text-[15px] placeholder:font-sans placeholder:text-base placeholder:text-ink-muted outline-none focus:outline-none focus-visible:outline-none sm:placeholder:text-lg"
          />

          {state === "valid" ? (
            // Once the address is complete, Paste gives way to a plain confirmation.
            <span className="flex shrink-0 items-center gap-1.5 px-2 text-sm font-semibold text-low">
              <CheckIcon />
              <span>
                Valid<span className="hidden sm:inline"> address</span>
              </span>
            </span>
          ) : (
            <button
              type="button"
              onClick={paste}
              className="h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold text-lavender transition-colors hover:bg-white/5"
            >
              Paste
            </button>
          )}

          <button type="submit" className="btn-primary hidden h-12 shrink-0 px-7 sm:inline-flex" disabled={busy}>
            {busy ? "Checking…" : "Check position"}
          </button>
        </div>

        {/* On a phone the main button sits under the box, the same size as in Hook's Nook and Wisdom of the Wind. */}
        <div className="mt-3 flex justify-center sm:hidden">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Checking…" : "Check position"}
          </button>
        </div>

        {/* The status line only takes space when it has something to say. */}
        <p
          id="address-status"
          role={error ? "alert" : undefined}
          aria-live="polite"
          className="flex items-center justify-center gap-2 px-2 text-center text-sm empty:hidden [&:not(:empty)]:mt-4"
        >
          <Status error={error} state={state} typed={typed} />
        </p>
      </form>
    </div>
  );
}

/** One line under the box that always says where things stand. */
function Status({ error, state, typed }: { error: string | null; state: ReturnType<typeof addressState>; typed: number }) {
  if (error) return <span className="text-high">{error}</span>;
  if (state === "invalid")
    return <span className="text-medium">Wallet addresses start with 0x and only use the numbers 0 to 9 and the letters a to f.</span>;
  if (state === "typing")
    return (
      <span className="text-ink-secondary">
        <span className="font-semibold text-ink">{typed}</span> of {ADDRESS_LENGTH} characters
      </span>
    );
  return null;
}

function WalletIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M19 7V5.5A1.5 1.5 0 0 0 17.5 4H5a2 2 0 0 0 0 4h14a1 1 0 0 1 1 1v3" />
      <path d="M3 6v12a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3" />
      <path d="M21 12v4h-4a2 2 0 0 1 0-4z" />
    </svg>
  );
}


function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}
