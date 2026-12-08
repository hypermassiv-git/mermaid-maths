"use client";

import { useEffect, useId, useRef, useState } from "react";
import { TokenIcon } from "@/components/TokenIcon";

/** Shared pill size so amount boxes and token pickers line up exactly in a sentence. */
export const PILL = "inline-flex h-10 items-center rounded-full bg-black/25 align-middle ring-1 ring-white/15";

/**
 * A token dropdown that shows each token's icon. Native selects can't show images, so this is a
 * small listbox: arrow keys move, Enter or Space picks, Escape or a click outside closes.
 */
export function TokenPicker({
  value,
  options,
  onChange,
  label,
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    setActive(Math.max(0, options.indexOf(value)));
    const onDoc = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    requestAnimationFrame(() => list.current?.focus());
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open, options, value]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    root.current?.querySelector("button")?.focus();
  };

  return (
    <span ref={root} className="relative inline-block align-middle">
      <button
        type="button"
        aria-label={`${label}: ${value}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`${PILL} gap-2 pl-3 pr-2 font-semibold transition-colors hover:bg-black/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-strong`}
      >
        <TokenIcon symbol={value} size={24} />
        <span className="max-w-[9rem] truncate">{value}</span>
        <svg viewBox="0 0 24 24" className={`size-4 shrink-0 text-ink-muted transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <ul
          ref={list}
          id={id}
          role="listbox"
          aria-label={label}
          tabIndex={-1}
          aria-activedescendant={`${id}-${active}`}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(options.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              pick(options[active]);
            } else if (e.key === "Escape" || e.key === "Tab") {
              setOpen(false);
            }
          }}
          className="absolute left-0 top-full z-20 mt-2 max-h-72 min-w-full overflow-y-auto rounded-panel bg-surface p-1.5 text-base shadow-panel ring-1 ring-white/15 focus:outline-none"
        >
          {options.map((s, i) => (
            <li
              key={s}
              id={`${id}-${i}`}
              role="option"
              aria-selected={s === value}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(s)}
              className={`flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-xl px-2.5 py-2 font-semibold ${
                i === active ? "bg-white/10" : ""
              } ${s === value ? "text-lavender" : "text-ink"}`}
            >
              <TokenIcon symbol={s} size={24} />
              {s}
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
