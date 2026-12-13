import { MfaSetupFlow } from "@/components/admin/mfa-setup-flow";

// No heading here: `AdminHeader` already renders this screen's single <h1> from the
// navigation table ("Two-Factor Setup", `lib/admin-nav.ts` EXTRA_PAGES). The page used
// to add its own, so the workspace showed two different titles for one screen. It also
// centred itself with `min-h-[70vh]`, which inside the workspace scroller means a form
// taller than the viewport starts below the fold.
export default function AdminMfaSetupPage() {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <p className="text-sm text-stone-600">
        Required before your privileged role activates — see the Authentication &amp; Authorization Model.
      </p>
      <MfaSetupFlow />
    </div>
  );
}
