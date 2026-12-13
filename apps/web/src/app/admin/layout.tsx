import { cookies } from "next/headers";
import { serverAuthFetch } from "@/lib/server-auth-fetch";
import { RAIL_COLLAPSED_COOKIE } from "@/lib/admin-rail";
import { AdminChrome } from "@/components/admin/admin-chrome";
import { Toaster } from "@/components/ui/toast";
import type { MyRoles } from "@/lib/api/roles";

// Chrome only — deliberately does no auth *gating* itself. The actual
// server-side guards live one level down, in the (public)/(authenticated)/
// (privileged) route group layouts, so that the entry points into the auth
// flow (login, mfa-verify) can render without a session while every other
// /admin route requires one.
//
// It does fetch the session, purely to decide which nav links are worth
// showing — best-effort only. If that fetch fails (API unreachable) this
// falls back to no nav rather than breaking the page; the real security
// boundary is unaffected either way.
async function getMyRolesOrNull(): Promise<MyRoles | null> {
  try {
    const res = await serverAuthFetch("/roles/me");
    if (!res.ok) return null;
    return (await res.json()) as MyRoles;
  } catch {
    return null;
  }
}

// Read the rail preference here rather than in the browser: the sidebar's width
// has to be right in the first HTML the client paints. A preference restored
// after mount shows a 16rem sidebar for a beat, then shoves the whole workspace
// 11rem to the right.
async function readRailCollapsed(): Promise<boolean> {
  try {
    return (await cookies()).get(RAIL_COLLAPSED_COOKIE)?.value === "1";
  } catch {
    // `cookies()` throws where there is no request to read from; an expanded
    // sidebar is the shape every layout was designed against.
    return false;
  }
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [me, railCollapsed] = await Promise.all([getMyRolesOrNull(), readRailCollapsed()]);

  return (
    <div className="h-screen overflow-hidden bg-stone-50">
      <Toaster />
      {me ? (
        <AdminChrome user={me} railCollapsed={railCollapsed}>
          {children}
        </AdminChrome>
      ) : (
        <div className="flex h-full flex-col">
          <div className="flex shrink-0 items-center gap-3 border-b border-stone-200 bg-white px-4 py-3 sm:px-6">
            {/* eslint-disable-next-line @next/next/no-img-element -- static
                brand SVG, no benefit from next/image's raster optimization */}
            <img src="/brand/tcm-logo-purple.svg" alt="TCM Foundation" className="h-6 w-auto" />
            <span className="text-sm font-medium text-stone-700">Admin</span>
          </div>
          {/* This branch is the only <main> for the sign-in, 2FA and password
              pages, so it carries their centering too — the pages themselves
              stay plain divs. */}
          <main className="tcm-auth-canvas min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
              {children}
            </div>
          </main>
        </div>
      )}
    </div>
  );
}
