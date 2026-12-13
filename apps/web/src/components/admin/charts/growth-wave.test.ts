import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GrowthWave } from "./growth-wave";
import type { DailyCount } from "@/lib/api/dashboard";

function window30(counts: number[]): DailyCount[] {
  const start = Date.UTC(2026, 10, 14);
  return counts.map((count, i) => ({
    date: new Date(start + i * 86_400_000).toISOString().slice(0, 10),
    count,
  }));
}

const zeros = (n: number) => new Array(n).fill(0);

function render(data: DailyCount[], total: number) {
  return renderToStaticMarkup(createElement(GrowthWave, { label: "Total accounts", data, total }));
}

/** All y coordinates in the plotted line, in order. */
function yCoords(html: string): number[] {
  const line = html.match(/d="(M [^"]*?)" fill="none"/)![1];
  const nums = [...line.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  return nums.filter((_, i) => i % 2 === 1);
}

describe("GrowthWave", () => {
  it("accumulates per-day sign-ups into the real running total", () => {
    const data = window30([...zeros(27), 1, 0, 2]);
    const html = render(data, 3);
    // The curve must end on the card's headline number and never invent a value.
    expect(html).toContain("+3 added · 0 to 3 total");
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
    const line = html.match(/d="(M [^"]*?)" fill="none"/)![1];
    expect((line.match(/[MC]/g) ?? []).length).toBe(data.length);
    expect(line.startsWith("M 0 ")).toBe(true);
    expect(line.endsWith("100 4")).toBe(true);
  });

  it("keeps control points inside the plot band so no peak is invented", () => {
    const data = window30([...zeros(20), 3, 0, 0, 1, ...zeros(5)]);
    const ys = yCoords(render(data, 4));
    expect(ys.length).toBe((data.length - 1) * 3 + 1);
    for (const y of ys) {
      expect(y).toBeGreaterThanOrEqual(4);
      expect(y).toBeLessThanOrEqual(34);
    }
  });

  it("rises monotonically, which is what a cumulative total must do", () => {
    const ys = yCoords(render(window30([...zeros(10), 2, 1, ...zeros(17)]), 3));
    const tops = ys.filter((_, i) => i % 3 === 0);
    for (let i = 1; i < tops.length; i++) {
      expect(tops[i]).toBeLessThanOrEqual(tops[i - 1]);
    }
  });

  it("draws a level line and states the fact when nothing changed", () => {
    const html = render(window30(zeros(30)), 3);
    expect(html).toContain("No new accounts in the last 30 days");
    expect(html).not.toContain("+0 added");
    expect(new Set(yCoords(html))).toEqual(new Set([19]));
  });

  it("does not go negative when accounts were deleted during the window", () => {
    const html = render(window30([...zeros(28), 4, 1]), 3);
    expect(html).not.toMatch(/-\d+ to/);
    expect(html).not.toContain("NaN");
  });

  it("says so when there is no series at all", () => {
    expect(render([], 3)).toContain("No history for this period.");
  });

  it("repeats the trend as text for assistive tech", () => {
    const html = render(window30([...zeros(27), 1, 0, 2]), 3);
    expect(html).toContain("1 account added, 1 total.");
    expect(html).toContain("2 accounts added, 3 total.");
    expect(html).toContain("accounts.</li>");
  });
});
