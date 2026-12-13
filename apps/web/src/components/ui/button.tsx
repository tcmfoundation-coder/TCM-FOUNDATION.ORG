import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "outline-danger"
  | "outline-inverse"
  | "solid-inverse";

export type ButtonSize = "default" | "sm" | "icon";

// `max-md:min-h-11` keeps the desktop density editors are used to while giving
// every control a 44px touch target on phones and tablets, where the same
// buttons are hit with a thumb (Apple HIG / WCAG 2.5.8 minimum).
//
// `duration-(--motion-fast)` plus a per-variant `active:` tone is the press state: a control
// that only changes on hover leaves touch users with no feedback at all, and the
// pressed colour has to be defined here rather than at call sites or the whole
// product ends up with a dozen different answers to "what does a click feel like".
const base =
  "inline-flex items-center justify-center gap-2 rounded-sm font-medium max-md:min-h-11 transition-colors duration-(--motion-fast) ease-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-50 disabled:pointer-events-none";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800",
  secondary: "border border-brand-600 text-brand-700 hover:bg-brand-50 active:bg-brand-100",
  ghost: "text-stone-600 hover:bg-stone-100 hover:text-stone-900 active:bg-stone-200",
  // Destructive actions get their own variant rather than a per-call
  // `className="bg-error"` override, so red means the same thing everywhere.
  danger: "bg-error text-white hover:bg-error-700 active:bg-error-800 focus-visible:outline-error",
  // For a destructive action that sits inside dense content (a table row) where
  // a solid red block would shout louder than the page needs to.
  "outline-danger": "border border-error/40 text-error hover:bg-error/10 active:bg-error/20 focus-visible:outline-error",
  // For use on dark/brand-colored backgrounds (e.g. the Get Involved band) —
  // a distinct variant rather than overriding `secondary` via className,
  // since same-specificity Tailwind utilities don't reliably override by
  // class order.
  "outline-inverse": "border border-white text-white hover:bg-white/10 active:bg-white/20 focus-visible:outline-white",
  // The highest-contrast option on a dark/brand background — for the one
  // CTA that should read as primary among several outline-inverse siblings
  // (e.g. "Donate" among the Get Involved band's actions).
  "solid-inverse": "bg-white text-brand-700 hover:bg-brand-50 active:bg-brand-100 focus-visible:outline-white",
};

const sizes: Record<ButtonSize, string> = {
  default: "px-5 py-2.5 text-sm",
  sm: "px-3 py-1.5 text-sm",
  // Square, for icon-only controls in dense toolbars and table rows. The
  // visible glyph stays 16px; only the hit area grows.
  icon: "size-9 shrink-0 max-md:size-11",
};

// Also usable to style a Next.js <Link> as a button: buttonStyles({ variant, size, className })
export function buttonStyles(options: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}): string {
  const { variant = "primary", size = "default", className = "" } = options;
  return [base, variants[variant], sizes[size], className].filter(Boolean).join(" ");
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({ variant = "primary", size = "default", className, ...props }: ButtonProps) {
  return <button className={buttonStyles({ variant, size, className })} {...props} />;
}
