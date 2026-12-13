"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button, buttonStyles } from "../ui/button";
import { Alert } from "../ui/alert";
import { verifyEmail } from "@/lib/api/auth";
import { ApiError } from "@/lib/api-client";

type Status = "idle" | "loading" | "done" | "invalid" | "error";

/**
 * Deliberately requires a click rather than verifying on page load, for the
 * same reason as the newsletter unsubscribe link: mail scanners and link
 * preview services fetch every URL in an incoming message, and acting on load
 * would consume a single-use token before the intended person ever read the
 * email — leaving them with a link that only ever says "already used".
 */
export function VerifyEmailForm({ token }: { token: string | undefined }) {
  const [status, setStatus] = useState<Status>(token ? "idle" : "invalid");

  async function handleVerify() {
    if (!token) return;
    setStatus("loading");
    try {
      await verifyEmail(token);
      setStatus("done");
    } catch (error) {
      // 400 is the backend's single answer for a malformed, unknown, expired
      // or already-used token — it deliberately distinguishes none of those, so
      // neither can this page. Anything else (5xx, network) is worth retrying.
      setStatus(error instanceof ApiError && error.status === 400 ? "invalid" : "error");
    }
  }

  if (status === "done") {
    return (
      <div className="flex flex-col gap-5">
        <Alert variant="success">
          Your email address is verified. The account profile now shows it as confirmed.
        </Alert>
        <p className="text-sm leading-relaxed text-stone-600">
          You can sign in with the credentials your administrator set for you. Your profile lists
          this address as verified.
        </p>
        <Link href="/admin/login" className={buttonStyles({ className: "w-fit" })}>
          Go to Sign In
        </Link>
      </div>
    );
  }

  if (status === "invalid") {
    return (
      <div className="flex flex-col gap-5">
        <Alert variant="warning">
          This verification link doesn&apos;t work. It may have expired after 24 hours, or it has
          already been used.
        </Alert>
        <p className="text-sm leading-relaxed text-stone-600">
          Nothing is wrong with your account — signing in and the rest of the platform keep working
          either way. Ask a TCM Foundation administrator to send a fresh verification link if you
          still need one.
        </p>
        <Link href="/admin/login" className={buttonStyles({ variant: "secondary", className: "w-fit" })}>
          Go to Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-base leading-relaxed text-stone-700">
        Confirm below that this address belongs to you. The link works once, so a mail scanner
        opening it automatically won&apos;t use it up.
      </p>

      {status === "error" && (
        <Alert variant="error">We couldn&apos;t verify that just now. Please try again in a moment.</Alert>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Button onClick={() => void handleVerify()} disabled={status === "loading"}>
          {status === "loading" && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          Verify Email Address
        </Button>
        <Link href="/admin/login" className="text-sm text-stone-600 underline-offset-4 hover:underline">
          Skip for now
        </Link>
      </div>
    </div>
  );
}
