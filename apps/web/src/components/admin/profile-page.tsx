"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck, ShieldAlert, Trash2, Upload } from "lucide-react";
import { ErrorState } from "../ui/error-state";
import { Skeleton } from "../ui/skeleton";
import { Button } from "../ui/button";
import { Alert } from "../ui/alert";
import { ProgressBar } from "../ui/progress-bar";
import { ConfirmDialog } from "./confirm-dialog";
import { Avatar, initialsFromEmail } from "./avatar";
import { showToast } from "../ui/toast";
import { ChangePasswordForm } from "./change-password-form";
import { LogoutButton } from "./logout-button";
import { StatusBadge, roleLabel } from "./status";
import { getMyRoles, type MyRoles } from "@/lib/api/roles";
import { myAvatarUrl, removeMyAvatar, setMyAvatar } from "@/lib/api/users";
import { AVATAR_MAX_BYTES, formatSizeLimit, validateAvatarFile } from "@/lib/media-limits";
import { ApiError } from "@/lib/api-client";

export function ProfilePage() {
  const [profile, setProfile] = useState<MyRoles | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [avatarStatus, setAvatarStatus] = useState<"idle" | "uploading" | "removing">("idle");
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function load() {
    try {
      setLoading(true);
      setError(null);
      const data = await getMyRoles();
      setProfile(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load your profile.");
    } finally {
      setLoading(false);
    }
  }

  // Release the blob URL of a file that was picked but never sent.
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  /**
   * Uploading a picture is the save: the API has no draft state, so a "confirm"
   * step would either re-upload the bytes or claim to hold a picture that is
   * already live. The local preview therefore appears while the transfer runs
   * and simply becomes the stored one when it finishes.
   */
  async function handlePick(file: File | undefined) {
    if (!file) return;
    const problem = validateAvatarFile(file);
    if (problem) {
      setAvatarError(problem);
      return;
    }
    setAvatarError(null);
    setAvatarStatus("uploading");
    setProgress(0);
    setPreviewUrl(URL.createObjectURL(file));
    try {
      await setMyAvatar(file, (fraction) =>
        setProgress(fraction === null ? null : Math.round(fraction * 100)),
      );
      showToast("Profile picture updated.", "success");
      // Two refreshes for two renderers: this component shows the new file size,
      // and the header comes from the server layout, which only re-reads
      // /roles/me when the router refetches the route tree.
      await load();
      router.refresh();
    } catch (err) {
      setAvatarError(
        err instanceof ApiError ? err.message : "Couldn’t upload your picture. Please try again.",
      );
    } finally {
      setAvatarStatus("idle");
      setProgress(null);
      setPreviewUrl(null);
    }
  }

  async function handleRemove() {
    setAvatarStatus("removing");
    setAvatarError(null);
    try {
      await removeMyAvatar();
      setConfirmRemove(false);
      showToast("Profile picture removed.", "success");
      await load();
      router.refresh();
    } catch (err) {
      setAvatarError(
        err instanceof ApiError ? err.message : "Couldn’t remove your picture. Please try again.",
      );
    } finally {
      setAvatarStatus("idle");
    }
  }

  useEffect(() => {
    // `load` is also called from the error state's retry action below — its
    // setState calls only ever run after an `await`, never synchronously
    // during this effect, so there's no render-cascade risk despite the
    // rule's shared-function heuristic (see application-submissions-list.tsx
    // for the same pattern).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex max-w-2xl flex-col gap-4">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <ErrorState title="Couldn't load your profile" description={error ?? undefined} onRetry={() => void load()} />
    );
  }

  return (
    <div className="flex max-w-2xl flex-col gap-10">
      <section className="flex flex-col gap-6">
        <h2 className="font-display text-lg font-medium text-stone-900">Profile</h2>

        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <p className="font-medium break-all text-stone-900">{profile.email}</p>
          <p className="text-sm text-stone-500">
            Member since{" "}
            {new Date(profile.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long" })}
          </p>
        </div>

        <div className="flex flex-col gap-4 rounded-sm border border-stone-200 p-4 sm:flex-row sm:items-center sm:gap-6">
          <Avatar
            initials={initialsFromEmail(profile.email)}
            src={previewUrl ?? myAvatarUrl(profile.avatarMediaId)}
            alt="Your profile picture"
            size="xl"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div>
              <h3 className="text-sm font-medium text-stone-800">Profile picture</h3>
              <p className="mt-0.5 text-xs text-stone-500">
                Shows beside your name in the admin header and on the accounts list.
                {" "}JPEG, PNG, WebP or GIF, up to {formatSizeLimit(AVATAR_MAX_BYTES)}.
              </p>
            </div>

            {avatarError && <Alert variant="error">{avatarError}</Alert>}
            {avatarStatus === "uploading" && <ProgressBar value={progress} label="Uploading picture" />}

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={avatarStatus !== "idle"}
                onClick={() => fileRef.current?.click()}
              >
                {avatarStatus === "uploading" ? (
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                  <Upload aria-hidden="true" className="size-4" />
                )}
                {profile.avatarMediaId ? "Replace picture" : "Upload picture"}
              </Button>
              {profile.avatarMediaId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={avatarStatus !== "idle"}
                  onClick={() => setConfirmRemove(true)}
                >
                  {avatarStatus === "removing" ? (
                    <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  ) : (
                    <Trash2 aria-hidden="true" className="size-4" />
                  )}
                  Remove
                </Button>
              )}
            </div>
            <p className="text-xs text-stone-500">
              {profile.avatarMediaId
                ? "Uploaded automatically — no separate save step."
                : "Nothing uploaded yet; the coloured circle is what others see."}
            </p>
          </div>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          aria-label="Choose a profile picture"
          onChange={(event) => {
            void handlePick(event.target.files?.[0]);
            event.target.value = "";
          }}
        />

        <ConfirmDialog
          open={confirmRemove}
          onClose={() => setConfirmRemove(false)}
          onConfirm={() => void handleRemove()}
          title="Remove your picture?"
          message="Your name will show as initials again. You can upload a picture at any time."
          confirmLabel="Remove picture"
          variant="danger"
          loading={avatarStatus === "removing"}
        />

        <dl className="grid gap-6 sm:grid-cols-2 text-sm">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">Email status</dt>
            <dd className="mt-1 text-stone-900">{profile.emailVerifiedAt ? "Verified" : "Not verified"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">Roles</dt>
            <dd className="mt-1 flex flex-col items-start gap-2">
              {profile.roles.length === 0 ? (
                <span className="text-stone-900">No roles assigned</span>
              ) : (
                profile.roles.map((r) => (
                  <span key={r.role} className="flex flex-wrap items-center gap-2">
                    <span className="text-stone-900">{roleLabel(r.role)}</span>
                    <StatusBadge status={r.status} />
                  </span>
                ))
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-6 border-t border-stone-200 pt-8">
        <h2 className="font-display text-lg font-medium text-stone-900">Security</h2>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          {profile.mfaEnabled ? (
            <>
              <ShieldCheck className="size-4 text-success" aria-hidden="true" />
              <span className="text-stone-700">Two-factor authentication is enabled.</span>
            </>
          ) : (
            <>
              <ShieldAlert className="size-4 text-warning" aria-hidden="true" />
              <span className="text-stone-700">Two-factor authentication is not set up.</span>
              <Link href="/admin/mfa-setup" className="text-brand-700 hover:text-brand-800">
                Set up now
              </Link>
            </>
          )}
        </div>

        <div>
          <h3 className="text-sm font-medium text-stone-800">Change Password</h3>
          <div className="mt-3">
            <ChangePasswordForm />
          </div>
        </div>

        <div className="border-t border-stone-200 pt-6">
          <LogoutButton />
        </div>
      </section>
    </div>
  );
}
