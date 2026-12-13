"use client";

import { logout } from "@/lib/api/auth";
import { Button } from "../ui/button";

/**
 * Shared by the standalone button and the account menu item, so the reason a
 * sign-out is a hard navigation lives in one place: admin/layout.tsx is a server
 * component shared by every /admin/* route (including login) that fetches the
 * session once and decides whether to render the privileged header and sidebar.
 * A client-side transition keeps that layout mounted with its now-stale "logged
 * in" data, so the chrome would keep rendering around the login page.
 */
export async function signOut() {
  await logout();
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional hard reload, see above
  window.location.href = "/admin/login";
}

export function LogoutButton() {
  return (
    <Button variant="ghost" size="sm" onClick={() => void signOut()}>
      Log Out
    </Button>
  );
}
