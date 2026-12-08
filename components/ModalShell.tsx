"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { CloseIcon } from "@/components/visuals";

/**
 * The walkthrough window, the family's pop-up (Wisdom of the Wind's share window matches it): a
 * fixed shell with a header, a body that scrolls on its own, progress dots and a pinned footer.
 * The shell never resizes between steps; only its content changes. Escape and the close button
 * close it, and focus stays inside. On phones it is a bottom sheet.
 */
export function ModalShell({
  title,
  description,
  onClose,
  headerAction,
  footer,
  dots,
  children,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  headerAction?: ReactNode;
  footer: ReactNode;
  dots?: { count: number; at: number };
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !panel.current) return;
      const items = panel.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="panel modal-in relative flex h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-b-none outline-none sm:h-[min(46rem,92dvh)] sm:rounded-b-card"
      >
        <header className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold leading-tight tracking-[0.02em]">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {headerAction}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex size-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/5 hover:text-ink"
            >
              <CloseIcon />
            </button>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-5 sm:px-6">{children}</div>
        {dots && dots.count > 1 && (
          <div className="flex shrink-0 items-center justify-center gap-1.5 pb-4" aria-hidden>
            {Array.from({ length: dots.count }, (_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all ${i === dots.at ? "w-6 bg-brand-from" : "w-1.5 bg-white/20"}`} />
            ))}
          </div>
        )}
        <footer className="flex shrink-0 gap-3 border-t border-white/10 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
          {footer}
        </footer>
      </div>
    </div>
  );
}
