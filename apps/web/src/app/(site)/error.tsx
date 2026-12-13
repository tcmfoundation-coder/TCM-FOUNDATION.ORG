"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui/button";

/**
 * Public-site error boundary.
 *
 * Without this file, an exception on any public page bubbles up to
 * app/error.tsx, which renders inside the root layout only — so the visitor
 * loses the site header and footer and has one way out. Because this boundary
 * sits under (site)/layout.tsx, the navigation stays on screen while the failed
 * content is replaced, which is the difference between a recoverable glitch and
 * a dead end.
 */
export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Log for operational visibility without exposing internals to the user
    // (never render error.message/stack — plan's Security Rules).
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <p className="text-xs font-medium uppercase tracking-wide text-error">Error</p>
      <h1 className="font-display text-3xl font-medium tracking-tight text-stone-900">
        We couldn&apos;t load this page.
      </h1>
      <p className="leading-relaxed text-stone-600">
        Something went wrong on our side. Please try again, or use the menu above to continue browsing.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="primary" onClick={reset}>
          Try Again
        </Button>
        <Link href="/contact" className={buttonStyles({ variant: "secondary" })}>
          Contact Us
        </Link>
      </div>
    </main>
  );
}
