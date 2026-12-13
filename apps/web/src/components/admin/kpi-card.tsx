import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export function KpiCard({
  label,
  value,
  detail,
  icon: Icon,
  href,
}: {
  label: string;
  value: number;
  detail?: string;
  icon: LucideIcon;
  /**
   * The module this count belongs to. A stat card is the shortest path to the
   * thing it measures, so where that path exists it is taken — but only from the
   * caller's permitted sections, so a card never offers a link the person would be
   * refused at. Without an href it stays a plain figure, which is what it is.
   */
  href?: string;
}) {
  const inner = (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        <Icon className="size-4.5" aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-col">
        <p className="font-display text-2xl font-semibold tabular-nums text-stone-900">
          {value.toLocaleString()}
        </p>
        <p className="text-xs text-stone-500">{label}</p>
        {detail && <p className="mt-0.5 text-xs text-stone-400">{detail}</p>}
      </div>
    </>
  );

  const classes =
    "flex h-full items-start gap-3 rounded-sm border border-stone-200 bg-white p-4 shadow-card";

  if (!href) {
    return <div className={classes}>{inner}</div>;
  }

  return (
    <Link
      href={href}
      className={`${classes} transition-[border-color,background-color,box-shadow,transform] duration-(--motion-base) ease-soft hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50/40 hover:shadow-raised active:translate-y-0 active:shadow-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700`}
    >
      {inner}
    </Link>
  );
}

