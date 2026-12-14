import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAuthConfig } from "@/lib/api/auth";
import { LoginForm } from "@/components/admin/login-form";
import { redirectIfSignedIn } from "@/lib/redirect-if-signed-in";

// Mirrors the fallback in admin/layout.tsx: if the API is unreachable,
// degrade to hiding the Google button rather than failing the whole page
// (and, at build time, rather than failing the static prerender).
async function getAuthConfigOrDefault() {
  try {
    return await getAuthConfig();
  } catch {
    return { googleEnabled: false };
  }
}

const BACK_TO_SITE_CLASS =
  "flex min-h-11 items-center gap-1.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export default async function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  // Someone who already has a session does not belong on the sign-in form.
  await redirectIfSignedIn();

  const config = await getAuthConfigOrDefault();
  const { error, sessionExpired } = await searchParams;

  return (
    // Phones: full-screen sheet (fixed so it covers the signed-out admin bar
    // and canvas); the photograph sits on top and the login sheet's arched
    // white lip overlaps its lower edge. From md up: the split card inside the
    // admin layout's centred canvas, exactly as before.
    <div className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-white md:static md:z-auto md:mx-auto md:grid md:w-full md:max-w-5xl md:grid-cols-2 md:overflow-hidden md:rounded-sm md:shadow-raised">
      <div className="relative h-[40dvh] max-h-[400px] min-h-[280px] shrink-0 overflow-hidden bg-plum md:hidden">
        <Image
          src="/brand/login-mosque.jpg"
          alt="Sheikh Zayed Grand Mosque domes, viewed through an arched doorway"
          fill
          priority
          sizes="(min-width: 768px) 1px, 100vw"
          className="object-cover object-[center_34%]"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-plum/75 via-plum/10 to-plum/30"
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-4 px-5 py-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- static brand SVG */}
          <img
            src="/brand/tcm-logo-white.svg"
            alt="TCM Foundation — The Corporate Muslimah Foundation"
            className="h-9 w-auto"
          />
          <Link href="/" className={`${BACK_TO_SITE_CLASS} text-white hover:text-white/85`}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to site
          </Link>
        </div>
      </div>

      <div className="relative flex flex-1 flex-col bg-white px-6 pt-5 pb-8 md:gap-10 md:p-10">
        <svg
          aria-hidden="true"
          viewBox="0 0 390 56"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-full h-14 w-full translate-y-px fill-white md:hidden"
        >
          <path d="M0 56 C 78 56 112 0 195 0 C 278 0 312 56 390 56 Z" />
        </svg>

        <div className="hidden items-center justify-between gap-4 md:flex">
          {/* eslint-disable-next-line @next/next/no-img-element -- static brand SVG */}
          <img
            src="/brand/tcm-logo-purple.svg"
            alt="TCM Foundation — The Corporate Muslimah Foundation"
            className="h-9 w-auto"
          />
          <Link href="/" className={`${BACK_TO_SITE_CLASS} text-stone-500 hover:text-stone-700`}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to site
          </Link>
        </div>

        <div className="flex flex-1 flex-col justify-center gap-5 md:gap-8">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-3xl font-medium text-stone-900">Admin sign in</h1>
            <p className="text-sm text-stone-600">Sign in to manage TCM Foundation content.</p>
          </div>
          <LoginForm
            googleEnabled={config.googleEnabled}
            googleError={typeof error === "string" ? error : undefined}
            sessionExpired={typeof sessionExpired === "string"}
          />
        </div>
      </div>

      <div className="relative hidden flex-col justify-end overflow-hidden bg-plum p-12 text-plum-foreground md:flex">
        <Image
          src="/brand/login-mosque.jpg"
          alt="Sheikh Zayed Grand Mosque domes, viewed through an arched doorway"
          fill
          sizes="(min-width: 768px) 50vw, 0px"
          className="object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-plum/90 via-plum/10 to-plum/30"
          aria-hidden="true"
        />
        <blockquote className="relative z-10 font-display text-2xl leading-snug font-medium">
          &ldquo;Building a future where every Muslim woman can thrive.&rdquo;
        </blockquote>
      </div>
    </div>
  );
}
