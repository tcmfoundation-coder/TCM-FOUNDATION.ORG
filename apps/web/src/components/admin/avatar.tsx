"use client";

import { useState } from "react";

/**
 * Administrator avatar, used by the header, the profile page and the accounts
 * list so the three can never disagree about what a given account looks like.
 *
 * Two rules shape it:
 *
 * - Letters until proven otherwise. An account with no picture shows initials
 *   from the address that identifies it; a stock person glyph reads as "no
 *   account", which is a different fact.
 * - A picture that fails to load is not allowed to leave a hole. The admin
 *   routes that serve avatars require a session, so a stale tab can lose the
 *   right to one; falling back to the initials keeps the interface legible
 *   instead of showing a browser-drawn broken-image mark.
 */
const SIZES = {
  sm: "size-7 text-[10px]",
  md: "size-8 text-xs",
  lg: "size-16 text-lg",
  xl: "size-24 text-2xl",
} as const;

export type AvatarSize = keyof typeof SIZES;

export function Avatar({
  initials,
  src,
  alt,
  size = "md",
  className,
}: {
  initials: string;
  /** Omit entirely for an account with no picture. */
  src?: string | null;
  alt?: string;
  size?: AvatarSize;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const box = `flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-50 font-semibold uppercase text-brand-700 ${SIZES[size]} ${className ?? ""}`;

  if (!src || failed) {
    return (
      <span aria-hidden="true" className={box}>
        {initials}
      </span>
    );
  }

  return (
    <span className={box}>
      {/* eslint-disable-next-line @next/next/no-img-element -- served by the app's own no-store avatar route, not a build-time asset */}
      <img
        src={src}
        alt={alt ?? ""}
        onError={() => setFailed(true)}
        className="size-full rounded-full object-cover"
      />
    </span>
  );
}

/** Accounts are identified by email alone, so the letters come from the local part. */
export function initialsFromEmail(email: string): string {
  const local = email.split("@")[0] ?? email;
  const letters = local.replace(/[^a-zA-Z0-9]+/g, " ").trim().split(" ");
  if (letters.length >= 2) return `${letters[0]?.[0] ?? ""}${letters[1]?.[0] ?? ""}`;
  return local.slice(0, 2);
}
