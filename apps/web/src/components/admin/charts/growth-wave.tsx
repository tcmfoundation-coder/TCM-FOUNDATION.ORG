"use client";

import { useId, useState } from "react";
import type { DailyCount } from "@/lib/api/dashboard";
import { formatCount, formatLongDate, formatShortDate, plural } from "./date-labels";

const PLOT_W = 100;
const PLOT_H = 40;
const TOP = 4;
const BOTTOM = 34;

/**
 * A smooth area wave of the account *total* over the window.
 *
 * `trends.userGrowth` counts accounts created on each day, so plotting it raw
 * beside a headline of "3 total accounts" shows twenty-seven zeros and a spike
 * where the question is really "how did the base get to three". Accumulating the
 * same real numbers answers that and ends on exactly the headline figure; nothing
 * here is estimated, smoothed away or invented.
 *
 * The vertical domain is the series' own min..max, not 0..max, because at three
 * accounts a zero baseline pins a truthful curve to the bottom edge and leaves a
 * plot that reads as broken. Both bounds are printed as text, so the shape is
 * never the only thing carrying the number.
 *
 * `preserveAspectRatio="none"` lets the curve fill any card width without
 * re-laying out, which would also stretch the stroke into a wedge — every stroke
 * here carries `vector-effect: non-scaling-stroke` so it stays 2px at any width.
 */
export function GrowthWave({
  label,
  data,
  total,
}: {
  label: string;
  data: DailyCount[];
  total: number;
}) {
  const gradientId = useId();
  const [activeDay, setActiveDay] = useState<number | null>(null);

  const added = data.reduce((sum, d) => sum + d.count, 0);
  // Deleting accounts mid-window can make the sign-ups exceed today's total, in
  // which case the curve starts at zero rather than a negative population.
  const base = Math.max(0, total - added);
  const series: number[] = [];
  let running = base;
  for (const day of data) {
    running += day.count;
    series.push(running);
  }

  const last = series.length - 1;
  const min = series.length ? Math.min(...series) : 0;
  const domain = (series.length ? Math.max(...series) : 0) - min;
  const x = (i: number) => (data.length === 1 ? PLOT_W / 2 : (i / (data.length - 1)) * PLOT_W);
  // A flat series has no range to spread across, so it sits mid-plot: a level
  // line, which is the honest picture of a base that never changed.
  const y = (v: number) =>
    domain === 0 ? (TOP + BOTTOM) / 2 : BOTTOM - ((v - min) / domain) * (BOTTOM - TOP);

  const points = series.map((v, i) => ({ x: x(i), y: y(v) }));
  const line = curve(points);
  const area = line
    ? `${line} L ${PLOT_W} ${PLOT_H} L 0 ${PLOT_H} Z`
    : "";

  const active = activeDay === null || activeDay > last ? null : series[activeDay];
  const marker = active === null ? last : activeDay!;

  if (data.length === 0) {
    return (
      <p className="flex h-24 items-center text-xs text-stone-500">No history for this period.</p>
    );
  }

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex items-center justify-between gap-2">
        <p
          className="truncate text-xs font-medium uppercase tracking-wide text-stone-500"
          title={label}
        >
          {label}
        </p>
        <span className="shrink-0 rounded-sm bg-stone-100 px-1.5 py-0.5 text-[11px] font-medium text-stone-500">
          last {data.length}d
        </span>
      </figcaption>

      <div className="relative h-24" onMouseLeave={() => setActiveDay(null)}>
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${PLOT_W} ${PLOT_H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-brand-600)" stopOpacity="0.26" />
              <stop offset="100%" stopColor="var(--color-brand-600)" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <line
            x1="0"
            y1={BOTTOM}
            x2={PLOT_W}
            y2={BOTTOM}
            stroke="var(--color-stone-200, #e7e5e4)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          {domain > 0 && (
            <line
              x1="0"
              y1={TOP}
              x2={PLOT_W}
              y2={TOP}
              stroke="var(--color-stone-200, #e7e5e4)"
              strokeWidth="1"
              strokeDasharray="2 4"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <path d={area} fill={`url(#${gradientId})`} />
          <path
            d={line}
            fill="none"
            stroke="var(--color-brand-600)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* One invisible column per day so the readout tracks the pointer across
            the whole width; the curve itself is too thin to aim at. Keyboard and
            assistive tech get the series from the list below instead. */}
        <div aria-hidden="true" className="absolute inset-0 flex">
          {data.map((day, index) => (
            <div
              key={day.date}
              onMouseEnter={() => setActiveDay(index)}
              className="h-full min-w-0 flex-1"
            />
          ))}
        </div>

        <span
          aria-hidden="true"
          style={{
            left: `${x(marker)}%`,
            top: `${(y(series[marker]) / PLOT_H) * 100}%`,
          }}
          className={`pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand-600 shadow-raised transition-[top,left] duration-(--motion-fast) ${
            active === null ? "opacity-70" : "opacity-100"
          }`}
        />

        {active !== null && (
          // Clamped so the readout stays inside the card at both ends of the axis.
          <span
            aria-hidden="true"
            style={{ left: `${Math.min(Math.max(x(marker), 16), 84)}%` }}
            className="pointer-events-none absolute bottom-[calc(100%+2px)] -translate-x-1/2 whitespace-nowrap rounded-sm border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium tabular-nums text-stone-800 shadow-raised"
          >
            {formatShortDate(data[marker]?.date)} · {formatCount(active)}
          </span>
        )}
      </div>

      <div className="flex justify-between text-[11px] tabular-nums text-stone-400">
        <span>{formatShortDate(data[0]?.date)}</span>
        <span>{formatShortDate(data[Math.floor((data.length - 1) / 2)]?.date)}</span>
        <span>{formatShortDate(data[last]?.date)}</span>
      </div>

      <p className="text-[11px] text-stone-500">
        {added === 0
          ? `No new accounts in the last ${data.length} days`
          : `+${added} added · ${formatCount(series[0])} to ${formatCount(series[last])} total`}
      </p>

      {/* The curve is decoration to assistive tech; this is the same series as
          text, so the trend never depends on reading a picture. */}
      <ul className="sr-only">
        <li>
          {formatLongDate(data[0]?.date)}: {accountWord(series[0])}.
        </li>
        {data.map((day, index) =>
          day.count > 0 ? (
            <li key={day.date}>
              {formatLongDate(day.date)}: {day.count} {plural(day.count, "account")} added,{" "}
              {formatCount(series[index])} total.
            </li>
          ) : null,
        )}
        <li>
          {formatLongDate(data[last]?.date)}: {accountWord(series[last])}.
        </li>
      </ul>
    </figure>
  );
}

/**
 * Catmull-Rom converted to cubic beziers. Each pair of control points is pushed
 * to the segment's own bounds so a bump in one direction can never overshoot
 * into the neighbours and invent a peak the data doesn't have.
 */
function curve(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  const first = points[0];
  if (points.length === 1) return `M ${first.x} ${first.y}`;

  let d = `M ${round(first.x)} ${round(first.y)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const lo = Math.min(p1.y, p2.y);
    const hi = Math.max(p1.y, p2.y);
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c1y = Math.min(hi, Math.max(lo, p1.y + (p2.y - p0.y) / 6));
    const c2y = Math.min(hi, Math.max(lo, p2.y - (p3.y - p1.y) / 6));
    d += ` C ${round(c1x)} ${round(c1y)}, ${round(c2x)} ${round(c2y)}, ${round(p2.x)} ${round(p2.y)}`;
  }
  return d;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

function accountWord(count: number): string {
  return `${formatCount(count)} ${plural(count, "account")}`;
}
