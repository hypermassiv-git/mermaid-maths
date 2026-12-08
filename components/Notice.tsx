import type { ReactNode } from "react";

/**
 * A heads-up or a soft failure, styled like Wisdom of the Wind's notices: a warm yellow strip with
 * plain text and, when there is one, a single action on the right (usually "Try again").
 */
export function Notice({ children, action, className = "" }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gradient-to-b from-yellow-400/30 to-yellow-500/35 px-4 py-3 text-sm backdrop-blur-xl ${className}`}
    >
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  );
}
