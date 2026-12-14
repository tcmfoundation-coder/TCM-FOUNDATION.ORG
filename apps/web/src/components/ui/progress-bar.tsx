/**
 * Upload/operation progress.
 *
 * `value` is 0–100, or null when the total is unknown (a browser that cannot
 * compute the byte length). The role and aria attributes make the fraction
 * available to assistive technology; the visible percentage exists because a
 * stalled transfer is otherwise indistinguishable from a slow one, which is
 * exactly the ambiguity that made previous uploads look broken.
 */
export function ProgressBar({
  value,
  label,
  className = "",
}: {
  value: number | null;
  label: string;
  className?: string;
}) {
  const known = value !== null;
  const percent = known ? Math.min(100, Math.max(0, Math.round(value))) : null;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex items-baseline justify-between gap-3 text-xs text-stone-600">
        <span>{label}</span>
        <span className="tabular-nums">{known ? `${percent}%` : "Uploading…"}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
        aria-valuetext={known ? `${percent}% complete` : "amount unknown"}
        className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200"
      >
        <div
          className={`h-full rounded-full bg-brand-600 transition-[width] duration-200 ease-out ${
            known ? "" : "w-1/3 animate-pulse"
          }`}
          style={known ? { width: `${percent}%` } : undefined}
        />
      </div>
    </div>
  );
}
