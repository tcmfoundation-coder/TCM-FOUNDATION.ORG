"use client";

import Link from "next/link";
import { trackEvent } from "@/lib/analytics";
import { buttonStyles, type ButtonVariant } from "../ui/button";
import { Magnetic } from "../ui/magnetic";

export function HeroCtaLink({
  href,
  label,
  variant,
  buttonVariant = "primary",
}: {
  href: string;
  label: string;
  variant: "A" | "B";
  buttonVariant?: ButtonVariant;
}) {
  const link = (
    <Link
      href={href}
      className={buttonStyles({ variant: buttonVariant })}
      onClick={() => trackEvent("ab_test_cta_click", { test: "hero_cta", variant })}
    >
      {label}
    </Link>
  );

  // Only the primary ask is magnetised. Two adjacent magnetic buttons in one row
  // compete for the cursor, and the outline variant is a way-out, not a way-in.
  return buttonVariant === "primary" ? <Magnetic>{link}</Magnetic> : link;
}
