import type { ReactNode } from "react";

/**
 * A labelled read-only value in a detail pane.
 *
 * Detail views used to repeat the same two-paragraph markup — a medium label
 * above a plain value — which reads like body copy to a screen reader because
 * nothing associates the two. As a `<div><dt><dd>` pair inside a `<dl>` the
 * association is real.
 */
export function DetailField({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-stone-900">{children}</dd>
    </div>
  );
}

export function DetailGrid({ children }: { children: ReactNode }) {
  return <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">{children}</dl>;
}
