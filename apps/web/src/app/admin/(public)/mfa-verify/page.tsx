import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Check } from "lucide-react";
import { MfaVerifyForm } from "@/components/admin/mfa-verify-form";
import { buttonStyles } from "@/components/ui/button";
import { redirectIfSignedIn } from "@/lib/redirect-if-signed-in";

export const metadata: Metadata = { title: "Two-Factor Verification" };

// Mirrors COOKIE_NAMES.MFA_PENDING in apps/api and the copies in proxy.ts and
// admin/layout.tsx: the web app has no import path into the API's constants.
const MFA_PENDING_COOKIE = "mfa_pending_token";

// Presence only, and it is presentation and nothing more. Whether the pending
// challenge is *valid* is decided by MfaPendingGuard on every request; this
// merely spares someone the indignity of typing six digits into a form that was
// never going to accept them, which is the difference between a dead screen and
// a sign-in link.
async function hasPendingChallenge(): Promise<boolean> {
  try {
    return Boolean((await cookies()).get(MFA_PENDING_COOKIE)?.value);
  } catch {
    // No request to read from — assume the challenge is there and let the
    // endpoint be the authority, rather than bouncing a valid attempt.
    return true;
  }
}

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-sm">
      {/* admin/layout.tsx owns the <main>, the centering and the horizontal
          padding for every signed-out admin page, so this is the card only. */}
      <div className="overflow-hidden rounded-sm bg-white shadow-raised">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-brand-700 via-brand-500 to-brand-800"
        />
        <div className="flex flex-col gap-8 p-7 sm:p-9">
          <div className="flex items-center justify-between gap-4">
            {/* Doubles as the way home, which is why there is no separate
                "Back to site" link competing with the one action that matters. */}
            <Link
              href="/"
              aria-label="TCM Foundation home"
              className="-m-1 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- static brand
                  SVG, no benefit from next/image's raster optimization */}
              <img src="/brand/tcm-logo-purple.svg" alt="" className="h-7 w-auto" />
            </Link>
            <ol className="flex items-center gap-2 text-xs" aria-label="Sign-in progress">
              <li className="flex items-center gap-1.5 text-stone-500">
                <span className="flex size-4 items-center justify-center rounded-full bg-brand-100 text-brand-800">
                  <Check aria-hidden="true" className="size-3" strokeWidth={2.5} />
                </span>
                Sign in
              </li>
              <li aria-current="step" className="flex items-center gap-1.5 font-medium text-brand-800">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-600" />
                Verify
              </li>
            </ol>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}

export default async function AdminMfaVerifyPage() {
  // Once login-verify has issued the session cookies this redirects, which is
  // what turns the form's router.refresh() into the completed navigation.
  await redirectIfSignedIn();

  if (!(await hasPendingChallenge())) {
    return (
      <AuthShell>
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-2xl font-medium text-stone-900">This step has expired</h1>
          <p className="text-sm text-stone-600">Sign in again to get a new code.</p>
        </div>
        <Link href="/admin/login" className={buttonStyles({ className: "justify-center" })}>
          Sign in again
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-2xl font-medium text-stone-900">Two-factor verification</h1>
          <p className="text-sm text-stone-600">Enter the 6-digit code from your authenticator app.</p>
        </div>

        <MfaVerifyForm />
      </div>
    </AuthShell>
  );
}
