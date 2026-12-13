"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { OtpInput } from "../ui/otp-input";
import { buttonStyles } from "../ui/button";
import { emptyOtp, isOtpComplete, otpCode } from "@/lib/otp";
import { mfaLoginVerify } from "@/lib/api/auth";
import { ApiError } from "@/lib/api-client";

type Phase = "editing" | "verifying" | "failed" | "throttled" | "offline" | "success" | "handoff";

// Reassurance thresholds, not failures. The endpoint answers in well under a
// second on a warm connection, so the page stays silent until "is it stuck?"
// becomes the likeliest thought. Neither one abandons the request: a
// client-side timeout on a state-changing auth POST would be worse than a slow
// spinner, because the server may well have issued the session by the time we
// declare it failed.
const SLOW_MS = 4000;

// How long a completed code waits before it is sent. Comfortably below what
// anyone perceives as a pause, long enough to absorb a two-box correction.
const AUTO_VERIFY_MS = 250;

// How long the confirmation holds before the dashboard handoff begins. Reading
// time, not animation time — reduced motion collapses the checkmark's drawing
// in CSS and must not take the message away as well.
const SUCCESS_HOLD_MS = 850;

const LOADING_COPY = ["Verifying code…", "Taking longer than expected. Please wait."] as const;

function classify(error: unknown): Phase {
  if (error instanceof ApiError) {
    // 429 is the per-IP throttle: this office or carrier has spent its window of
    // attempts. Nothing about the account is known at that point.
    if (error.status === 429) return "throttled";
    // 401 covers both a wrong code and an expired pending challenge, and the
    // backend keeps those indistinguishable on purpose — so one message, offering
    // both corrections.
    if (error.status === 401) return "failed";
  }
  return "offline";
}

export function MfaVerifyForm() {
  const router = useRouter();
  const [slots, setSlots] = useState<string[]>(emptyOtp);
  const [phase, setPhase] = useState<Phase>("editing");
  const [slow, setSlow] = useState(false);
  const [focusToken, setFocusToken] = useState(0);
  const [shaking, setShaking] = useState(false);

  // Both guards exist so "six digits" cannot become "several requests". The ref
  // is what makes that true for two keystrokes inside one render, and it is a ref
  // rather than state because re-rendering must not be the thing that blocks a
  // request — the backend allows ten attempts per five minutes and locks an
  // account after five failures, so a duplicate costs the user real budget.
  const inFlight = useRef(false);
  const lastSubmitted = useRef("");
  const slowTimer = useRef<number | null>(null);
  const pendingAuto = useRef<number | null>(null);

  const cancelAutoVerify = () => {
    if (pendingAuto.current !== null) {
      window.clearTimeout(pendingAuto.current);
      pendingAuto.current = null;
    }
  };

  const clearSlowTimer = () => {
    if (slowTimer.current !== null) {
      window.clearTimeout(slowTimer.current);
      slowTimer.current = null;
    }
  };

  useEffect(() => () => {
    clearSlowTimer();
    cancelAutoVerify();
  }, []);

  useEffect(() => {
    if (phase !== "success") return;
    const id = window.setTimeout(() => {
      setPhase("handoff");
      // refresh() on its own, for the reason documented in
      // redirect-if-signed-in.ts: this page redirects once a session exists, so
      // refreshing the current route re-renders the shared admin layout against
      // the new cookies and lands the user on the dashboard in one round trip.
      // Which dashboard, and whether they get one at all, stays the server's
      // answer from /roles/me — never a role read in here.
      router.refresh();
    }, SUCCESS_HOLD_MS);
    return () => window.clearTimeout(id);
  }, [phase, router]);

  async function verify(next: string, { allowSameCode = false }: { allowSameCode?: boolean } = {}) {
    cancelAutoVerify();
    // Judged on the code handed in, never on `slots` from this closure: the
    // auto-verify timer is armed during the keystroke that completes the row, so
    // it fires against a render where the sixth box is still empty. Reading
    // `slots` here throws away the attempt — which is invisible on a manual
    // submit and fatal for the "six digits verify themselves" requirement.
    if (inFlight.current || !isOtpComplete(next.split(""))) return;
    if (!allowSameCode && next === lastSubmitted.current) return;

    inFlight.current = true;
    lastSubmitted.current = next;
    setSlow(false);
    setPhase("verifying");
    clearSlowTimer();
    slowTimer.current = window.setTimeout(() => {
      slowTimer.current = null;
      setSlow(true);
    }, SLOW_MS);

    try {
      // Awaited to the end: the session cookies have to be committed before
      // anything asks the server who we are, and nothing may claim success
      // before this promise resolves.
      await mfaLoginVerify(next);
      clearSlowTimer();
      setSlow(false);
      setPhase("success");
    } catch (error) {
      clearSlowTimer();
      setSlow(false);
      setPhase(classify(error));
      setShaking(true);
      // Back to the first box with its digit selected, so the fastest correction
      // is the one already armed. The other five stay put: one mistyped digit
      // should not cost the person the whole code.
      setFocusToken((token) => token + 1);
      if (!(error instanceof ApiError)) {
        // A non-ApiError is a defect rather than a server verdict. It still gets
        // the honest "couldn't reach it" message, but it must not be silent.
        console.error("MFA verification failed unexpectedly", error);
      }
    } finally {
      inFlight.current = false;
    }
  }

  const code = otpCode(slots);
  const locked = phase === "verifying" || phase === "success" || phase === "handoff";
  const settled = phase === "success" || phase === "handoff";

  // Re-arming happens the moment the row stops being complete, so a person who
  // erases a digit and retypes the *same* code is not silently refused a second
  // attempt.
  const handleSlots = (next: string[]) => {
    if (!isOtpComplete(next)) {
      cancelAutoVerify();
      // An incomplete row is no longer an attempt, so the code the server just
      // rejected becomes eligible again once it is reassembled.
      lastSubmitted.current = "";
    }
    setSlots(next);
  };

  // Auto-verification waits out a short beat rather than firing on the keystroke.
  // A code corrected across two or three boxes then produces one request when the
  // person pauses, not one per digit — which matters because the backend locks
  // the account after five failures and throttles the network after ten in five
  // minutes. `lastSubmitted` and `inFlight` still make a duplicate impossible.
  const scheduleAutoVerify = (next: string) => {
    if (inFlight.current || next === lastSubmitted.current) return;
    cancelAutoVerify();
    pendingAuto.current = window.setTimeout(() => {
      pendingAuto.current = null;
      void verify(next);
    }, AUTO_VERIFY_MS);
  };

  const message = {
    failed: "Invalid or expired code. Try again.",
    throttled: "Too many attempts. Wait a minute.",
    offline: "Connection problem. Please try again.",
  } as const;

  return (
    <div className="flex flex-col gap-6">
      {/* Mounted for the life of the page and never re-keyed, which is what makes
          the status change announce. A live region that swaps out alongside its
          text is a region a screen reader may never have seen. */}
      <p className="sr-only" aria-live="polite">
        {phase === "verifying"
          ? LOADING_COPY[slow ? 1 : 0]
          : phase === "success"
            ? "Code verified. Signing you in."
            : phase === "handoff"
              ? "Preparing your dashboard."
              : message[phase as "failed" | "throttled" | "offline"] ?? ""}
      </p>

      {settled ? (
        <div className="flex flex-col items-center gap-5 py-4 text-center">
          <svg viewBox="0 0 52 52" className="tcm-verify-check size-14" aria-hidden="true">
            <circle cx="26" cy="26" r="24" pathLength={1} />
            <path d="M15.5 26.5 l7.5 7.5 l14 -16" pathLength={1} />
          </svg>
          <p className="font-display text-xl font-medium text-stone-900">
            {phase === "success" ? "Code verified" : "Preparing your dashboard…"}
          </p>
          {phase === "handoff" && (
            // If the refresh cannot finish — API gone mid-handoff — nobody is
            // stranded next to a checkmark. A plain link, so the server still
            // decides what they are authorised to see.
            <Link href="/admin/dashboard" className={buttonStyles({ variant: "secondary" })}>
              Continue to dashboard
            </Link>
          )}
        </div>
      ) : (
        <>
          <form
            noValidate
            className="flex flex-col gap-4"
            aria-busy={locked}
            onSubmit={(event) => {
              event.preventDefault();
              void verify(code);
            }}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-medium text-stone-800">Authentication code</span>
              {code.length > 0 && !locked && (
                <button
                  type="button"
                  onClick={() => {
                    setSlots(emptyOtp());
                    lastSubmitted.current = "";
                    setPhase("editing");
                    setFocusToken((token) => token + 1);
                  }}
                  className="-m-1 min-h-11 rounded-sm px-1 text-sm text-stone-500 transition-colors duration-[var(--motion-fast)] ease-soft hover:text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                >
                  Clear
                </button>
              )}
            </div>

            <div data-shake={shaking ? "true" : undefined} onAnimationEnd={() => setShaking(false)}>
              <OtpInput
                label="Authentication code"
                slots={slots}
                onSlotsChange={handleSlots}
                onComplete={scheduleAutoVerify}
                readOnly={locked}
                invalid={phase === "failed" || phase === "throttled"}
                describedByIds={phase === "failed" || phase === "throttled" || phase === "offline" ? ["otp-error"] : []}
                focusToken={focusToken}
              />
            </div>

            {phase === "verifying" && (
              <p className="flex items-center gap-2 text-sm text-stone-700" aria-hidden="true">
                <Loader2 className="size-4 shrink-0 animate-spin text-brand-700" />
                {LOADING_COPY[slow ? 1 : 0]}
              </p>
            )}

            {(phase === "failed" || phase === "throttled" || phase === "offline") && (
              <p id="otp-error" role="alert" className="text-sm text-error">
                {message[phase]}
              </p>
            )}

            {phase === "failed" && (
              // Only said when it is wanted: authenticator codes rotate, and a
              // person who has just been refused is the one who needs to know the
              // code they are holding may already be gone.
              <p className="text-sm text-stone-600">Codes change every 30 seconds — use the newest one.</p>
            )}

            {(phase === "offline" || phase === "throttled") && (
              <button
                type="button"
                disabled={!isOtpComplete(slots)}
                onClick={() => void verify(code, { allowSameCode: true })}
                className={buttonStyles({ className: "justify-center" })}
              >
                Try again
              </button>
            )}
          </form>

          {phase === "failed" ? (
            <p className="border-t border-stone-200 pt-4 text-sm text-stone-600">
              Still stuck?{" "}
              <Link
                href="/admin/login"
                className="rounded-sm text-brand-700 underline-offset-4 transition-colors duration-[var(--motion-fast)] ease-soft hover:text-brand-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
              >
                Sign in again
              </Link>{" "}
              or ask a Super Administrator to reset two-factor.
            </p>
          ) : (
            <Link
              href="/admin/login"
              className="-m-1 self-start rounded-sm px-1 text-sm text-stone-500 transition-colors duration-[var(--motion-fast)] ease-soft hover:text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            >
              Sign in again
            </Link>
          )}
        </>
      )}
    </div>
  );
}
