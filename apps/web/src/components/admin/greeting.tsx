"use client";

import { useSyncExternalStore } from "react";

const GREETINGS = ["Good morning", "Good afternoon", "Good evening"] as const;

// The clock belongs to the browser, not the render. Computed on the server it
// reflects the server's zone — a Render instance in UTC tells a Mumbai editor
// "Good evening" at 6am. Reading it through an external store keeps the client
// value out of the server HTML instead of patching it with a state update after
// mount, and the static fallback renders at the same size so the heading doesn't
// shift.
function subscribeToClock() {
  return () => {};
}

function readLocalHour() {
  return new Date().getHours();
}

function greetingFor(hour: number | null): string {
  if (hour === null) return "Welcome back";
  return hour < 12 ? GREETINGS[0] : hour < 18 ? GREETINGS[1] : GREETINGS[2];
}

export function Greeting({ name }: { name: string }) {
  const hour = useSyncExternalStore(subscribeToClock, readLocalHour, () => null);

  return (
    <>
      {greetingFor(hour)}, {name}
    </>
  );
}

// The day the same way: a person's server may be in another zone than they are,
// and "today" on a dashboard must be theirs. The snapshot is the local calendar
// date as an ISO string, which only changes at midnight, so it is stable between
// renders the way useSyncExternalStore requires.
function readLocalDay(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function TodayDate() {
  const iso = useSyncExternalStore(subscribeToClock, readLocalDay, () => null);

  return (
    <time dateTime={iso ?? undefined}>
      {iso
        ? new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })
        : "\u00A0"}
    </time>
  );
}
