/**
 * A single block of placeholder content.
 *
 * `.tcm-skeleton` (globals.css) draws the block and sends one soft highlight across
 * it on a transform. The previous `animate-pulse` made every table and card on the
 * site throb at 2Hz, which is attention the content has not earned yet; a slow sweep
 * reads as "this is arriving". Under `prefers-reduced-motion` the sweep stops and the
 * block stays a flat shape, so a skeleton never depends on animation to be legible.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={`tcm-skeleton rounded-sm ${className ?? ""}`} />;
}
