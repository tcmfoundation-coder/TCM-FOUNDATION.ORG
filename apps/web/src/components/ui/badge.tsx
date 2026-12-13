import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger" | "info";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-stone-100 text-stone-700 border-stone-200",
  brand: "bg-brand-50 text-brand-700 border-brand-200",
  success: "bg-success/10 text-success border-success/25",
  warning: "bg-warning/10 text-warning border-warning/25",
  danger: "bg-error/10 text-error border-error/25",
  info: "bg-brand-50 text-brand-700 border-brand-200",
};

// `dot` exists so a status pill never relies on hue alone: the shape carries
// the state as well, which is what keeps it readable in greyscale print, for
// colour-blind visitors, and for anyone whose screen is washed out by sunlight.
// Use only for information that's actually meaningful (a status, a
// category) — never decorative labels like "NEW" or "FEATURED".
export function Badge({
  children,
  tone = "neutral",
  dot = false,
  className = "",
}: {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border px-2 py-0.5 text-xs font-medium ${TONES[tone]} ${className}`}
    >
      {dot && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />}
      {children}
    </span>
  );
}
