"use client";

import { useState } from "react";
import type { DailyCount } from "@/lib/api/dashboard";
import { formatCount, formatLongDate, formatShortDate, plural } from "./date-labels";

// 30 daily counts as one column per day rather than a connected line. A daily
// count is a discrete quantity, so column height encodes it directly, while a
// line invites reading slope and shape out of a series that is mostly zeros —
// and `preserveAspectRatio="none"` on a stretched polyline turned a single
// quiet day into a dramatic spike.
//
// Every day keeps a faint track behind its fill, so an inactive period still
// reads as a complete 30-day timeline instead of a flat line that looks like a
// chart which failed to draw.
//
// Marks carry a 2px sub-radius rather than the interface's 4px: at four columns
// a day is ~6px wide, where `rounded-sm` would round each one into a lozenge.
export function TrendChart({ label, data }: { label: string; data: DailyCount[] }) {
  const [activeDay, setActiveDay] = useState<number | null>(null);

  const total = data.reduce((sum, d) => sum + d.count, 0);
  const peak = data.reduce(
    (best, d, i) => (d.count > best.count ? { index: i, count: d.count } : best),
    { index: 0, count: 0 },
  );
  const activeDays = data.filter((d) => d.count > 0).length;
  const active = activeDay === null ? null : data[activeDay];
  // A bar is a fraction of the busiest day, but a day that contributed 1 of 40
  // would otherwise vanish at this height, so a non-zero day always shows.
  const barHeight = (count: number) => Math.max((count / Math.max(peak.count, 1)) * 100, 10);
  const caption =
    total === 0
      ? `No activity in the last ${data.length} days`
      : peak.count === 1
        ? `1 on ${formatShortDate(data[peak.index]?.date)}`
        : `Peak ${peak.count} on ${formatShortDate(data[peak.index]?.date)}`;

  return (
    <figure className="flex flex-col gap-3 rounded-sm border border-stone-200 bg-white p-4 shadow-card">
      <figcaption className="flex items-center justify-between gap-2">
        <p className="truncate text-xs font-medium uppercase tracking-wide text-stone-500" title={label}>
          {label}
        </p>
        <span className="shrink-0 rounded-sm bg-stone-100 px-1.5 py-0.5 text-[11px] font-medium text-stone-500">
          last {data.length}d
        </span>
      </figcaption>

      <div className="flex flex-col gap-1">
        <p className="font-display text-3xl font-medium leading-none tabular-nums text-stone-900">
          {formatCount(total)}
        </p>
        <p className="text-[11px] text-stone-500">
          {caption}
          {total > 0 && <span className="text-stone-400"> · {activeDays} {plural(activeDays, "day")} active</span>}
        </p>
      </div>

      {data.length === 0 ? (
        <p className="flex h-24 items-center text-xs text-stone-500">No data for this period.</p>
      ) : (
        <div className="relative">
          <div className="flex h-24 items-end gap-[3px]" onMouseLeave={() => setActiveDay(null)}>
            {data.map((day, index) => (
              <div
                key={day.date}
                className="relative flex h-full min-w-0 flex-1 items-end"
                onMouseEnter={() => setActiveDay(index)}
              >
                <span aria-hidden="true" className="absolute inset-0 rounded-[2px] bg-stone-100" />
                {day.count > 0 && (
                  <span
                    aria-hidden="true"
                    style={{ height: `${barHeight(day.count)}%` }}
                    className={`relative w-full rounded-t-[2px] transition-colors ${
                      activeDay === index ? "bg-brand-700" : "bg-brand-600"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          {active && (
            // Clamped so the readout stays inside the card at both ends of the
            // axis, where its own centring would push it over the border.
            <span
              aria-hidden="true"
              style={{ left: `${Math.min(Math.max(((activeDay! + 0.5) / data.length) * 100, 16), 84)}%` }}
              className="pointer-events-none absolute bottom-[calc(100%+4px)] -translate-x-1/2 whitespace-nowrap rounded-sm border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium tabular-nums text-stone-800 shadow-raised"
            >
              {formatShortDate(active.date)} · {active.count}
            </span>
          )}

          <div className="mt-2 flex justify-between border-t border-stone-200 pt-1.5 text-[11px] tabular-nums text-stone-400">
            <span>{formatShortDate(data[0]?.date)}</span>
            <span>{formatShortDate(data[Math.floor((data.length - 1) / 2)]?.date)}</span>
            <span>{formatShortDate(data[data.length - 1]?.date)}</span>
          </div>
        </div>
      )}

      {/* The columns are decoration to assistive tech; this is the same series as
          text, so the trend never depends on reading a picture. */}
      <ul className="sr-only">
        {data.filter((day) => day.count > 0).length === 0 ? (
          <li>No activity recorded in the last {data.length} days.</li>
        ) : (
          data
            .filter((day) => day.count > 0)
            .map((day) => (
              <li key={day.date}>
                {formatLongDate(day.date)}: {day.count}
              </li>
            ))
        )}
      </ul>
    </figure>
  );
}
