/**
 * Shared row-sorting primitives for the admin tables.
 *
 * Five admin lists need identical behaviour, so the comparison lives here rather
 * than in one component that the others import sideways. Column keys are dynamic —
 * they come from `Column<T>.key` — so the helpers stay untyped at the row level and
 * are checked by the caller. `sortRows` is the only export: the two steps it composes
 * are meaningless on their own, and exporting them invited lists to sort half a row.
 */

function valueOf(item: unknown, key: string): unknown {
  return (item as Record<string, unknown> | null | undefined)?.[key];
}

/** Missing values sort last in either direction so blanks never crowd the top. */
function compareValues(a: unknown, b: unknown): number {
  const emptyA = a === null || a === undefined || a === "";
  const emptyB = b === null || b === undefined || b === "";
  if (emptyA && emptyB) return 0;
  if (emptyA) return 1;
  if (emptyB) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  if (a instanceof Date || b instanceof Date) return new Date(String(a)).getTime() - new Date(String(b)).getTime();
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

/** Returns a new array; the caller's list is left untouched. */
export function sortRows<T>(items: T[], key: string, direction: "asc" | "desc"): T[] {
  const factor = direction === "asc" ? 1 : -1;
  return [...items].sort((a, b) => compareValues(valueOf(a, key), valueOf(b, key)) * factor);
}
