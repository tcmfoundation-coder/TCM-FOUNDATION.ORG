"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Modal } from "../ui/modal";
import { EmptyState } from "../ui/empty-state";
import { ListHeader } from "./list-header";
import { StatusBadge, roleLabel } from "./status";
import { assignRole, revokeRole } from "@/lib/api/roles";
import {
  deactivateStaffUser,
  reactivateStaffUser,
  staffAvatarUrl,
  type PrivilegedRole,
  type StaffUser,
} from "@/lib/api/users";
import { ApiError } from "@/lib/api-client";
import { Avatar, initialsFromEmail } from "./avatar";
import { CreateStaffUserForm } from "./create-staff-user-form";

const ALL_ROLES: PrivilegedRole[] = ["CONTENT_EDITOR", "ADMINISTRATOR", "SUPER_ADMINISTRATOR"];

function assignableRoles(user: StaffUser): PrivilegedRole[] {
  return ALL_ROLES.filter((role) => {
    const existing = user.roles.find((r) => r.role === role);
    return !existing || existing.status === "REVOKED" || existing.status === "EXPIRED";
  });
}

export function UsersRolesContent({
  initialUsers,
  canManage,
  currentUserId,
}: {
  initialUsers: StaffUser[];
  canManage: boolean;
  currentUserId: string;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<StaffUser | null>(null);

  async function handleAssign(userId: string, role: PrivilegedRole) {
    const key = `${userId}:${role}:assign`;
    setPendingAction(key);
    setActionError(null);
    try {
      await assignRole(userId, role);
      router.refresh();
    } catch {
      setActionError(`Couldn't assign ${roleLabel(role)}. Please try again.`);
    } finally {
      setPendingAction(null);
    }
  }

  async function handleRevoke(userId: string, role: PrivilegedRole) {
    const key = `${userId}:${role}:revoke`;
    setPendingAction(key);
    setActionError(null);
    try {
      await revokeRole(userId, role);
      router.refresh();
    } catch {
      setActionError(`Couldn't revoke ${roleLabel(role)}. Please try again.`);
    } finally {
      setPendingAction(null);
    }
  }

  async function confirmDeactivate() {
    if (!deactivateTarget) return;
    const userId = deactivateTarget.id;
    setPendingAction(`${userId}:deactivate`);
    setActionError(null);
    try {
      await deactivateStaffUser(userId);
      setDeactivateTarget(null);
      router.refresh();
    } catch (error) {
      // Surfaced verbatim: the API's own message covers the specific reasons
      // this can fail (last Super Administrator, self-deactivation), and a
      // generic fallback would hide exactly the information the admin needs.
      setActionError(
        error instanceof ApiError ? error.message : "Couldn't deactivate this account. Please try again.",
      );
      setDeactivateTarget(null);
    } finally {
      setPendingAction(null);
    }
  }

  async function handleReactivate(userId: string) {
    const key = `${userId}:reactivate`;
    setPendingAction(key);
    setActionError(null);
    try {
      await reactivateStaffUser(userId);
      router.refresh();
    } catch {
      setActionError("Couldn't reactivate this account. Please try again.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <ListHeader
        description={
          canManage
            ? "Manage staff accounts and privileged role assignment. A role stays inactive until its owner finishes two-factor setup."
            : "Staff accounts and their role status (view only). Ask a Super Administrator to change a role."
        }
      >
        {canManage && (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden="true" className="size-4" />
            Add staff member
          </Button>
        )}
      </ListHeader>

      {actionError && (
        <p role="alert" className="text-sm text-error">
          {actionError}
        </p>
      )}

      {initialUsers.length === 0 ? (
        <EmptyState title="No staff accounts yet" description="Staff accounts created here will appear in this list." />
      ) : (
        <div className="overflow-x-auto rounded-sm border border-stone-200 bg-white shadow-card">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">Staff accounts, two-factor status, granted roles and available actions</caption>
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Email
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  2FA
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Roles
                </th>
                {canManage && (
                  <th scope="col" className="px-4 py-3 font-medium">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {initialUsers.map((user) => {
                const deactivated = Boolean(user.deactivatedAt);
                return (
                  <tr key={user.id} className={deactivated ? "bg-stone-50" : undefined}>
                    <td className="px-4 py-3 align-top text-stone-800">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Same avatar component as the header, so a picture that
                            cannot be fetched here (this route needs the
                            administrator role) degrades to initials instead of a
                            broken-image glyph in the middle of a table. */}
                        <Avatar
                          initials={initialsFromEmail(user.email)}
                          src={staffAvatarUrl(user.id, user.avatarMediaId)}
                          size="sm"
                        />
                        <span className="break-all font-medium text-stone-900">{user.email}</span>
                        {user.id === currentUserId && <Badge tone="brand">You</Badge>}
                        {deactivated && <Badge tone="neutral" dot>Deactivated</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className="flex items-center gap-1.5 text-stone-600">
                        {user.mfaEnabled ? (
                          <ShieldCheck aria-hidden="true" className="size-3.5 shrink-0 text-success" />
                        ) : (
                          <ShieldAlert aria-hidden="true" className="size-3.5 shrink-0 text-warning" />
                        )}
                        {user.mfaEnabled ? "Enabled" : "Not set up"}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      {user.roles.length === 0 ? (
                        <span className="text-stone-500">None</span>
                      ) : (
                        <ul className="flex flex-col gap-1.5">
                          {user.roles.map((r) => {
                            const selfSuperAdmin = user.id === currentUserId && r.role === "SUPER_ADMINISTRATOR";
                            const revocable = r.status === "ACTIVE" || r.status === "PENDING_MFA";
                            return (
                              <li key={r.role} className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                                <span className="text-stone-800">{roleLabel(r.role)}</span>
                                <StatusBadge status={r.status} />
                                {canManage && revocable && (
                                  <Button
                                    variant="outline-danger"
                                    size="sm"
                                    disabled={pendingAction !== null || selfSuperAdmin}
                                    aria-label={
                                      selfSuperAdmin
                                        ? `Revoke ${roleLabel(r.role)} — you can't revoke your own Super Administrator role`
                                        : `Revoke ${roleLabel(r.role)} from ${user.email}`
                                    }
                                    onClick={() => void handleRevoke(user.id, r.role as PrivilegedRole)}
                                  >
                                    {pendingAction === `${user.id}:${r.role}:revoke` && (
                                      <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                                    )}
                                    Revoke
                                  </Button>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-col gap-3">
                          {assignableRoles(user).length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {assignableRoles(user).map((role) => (
                                <Button
                                  key={role}
                                  variant="secondary"
                                  size="sm"
                                  disabled={pendingAction !== null || deactivated}
                                  aria-label={`Grant ${roleLabel(role)} to ${user.email}`}
                                  onClick={() => void handleAssign(user.id, role)}
                                >
                                  {pendingAction === `${user.id}:${role}:assign` ? (
                                    <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                                  ) : (
                                    <Plus aria-hidden="true" className="size-3.5" />
                                  )}
                                  {roleLabel(role)}
                                </Button>
                              ))}
                            </div>
                          )}
                          {deactivated ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              className="w-fit"
                              disabled={pendingAction !== null}
                              onClick={() => void handleReactivate(user.id)}
                            >
                              {pendingAction === `${user.id}:reactivate` && (
                                <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                              )}
                              Reactivate account
                            </Button>
                          ) : (
                            <Button
                              variant="outline-danger"
                              size="sm"
                              className="w-fit"
                              disabled={pendingAction !== null || user.id === currentUserId}
                              aria-label={
                                user.id === currentUserId
                                  ? "Deactivate account — you can't deactivate your own account"
                                  : `Deactivate ${user.email}`
                              }
                              onClick={() => setDeactivateTarget(user)}
                            >
                              Deactivate account
                            </Button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {canManage && (
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add staff member">
          <CreateStaffUserForm
            onCreated={() => {
              setCreateOpen(false);
              router.refresh();
            }}
          />
        </Modal>
      )}

      {canManage && (
        <Modal open={deactivateTarget !== null} onClose={() => setDeactivateTarget(null)} title="Deactivate account">
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-stone-700">
              {deactivateTarget && (
                <>
                  <strong className="font-medium text-stone-900 break-all">{deactivateTarget.email}</strong> will
                  immediately lose access — their current session ends and they can&apos;t sign back in until an
                  administrator reactivates the account.
                </>
              )}
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setDeactivateTarget(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={pendingAction !== null}
                onClick={() => void confirmDeactivate()}
              >
                {pendingAction === `${deactivateTarget?.id}:deactivate` && (
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                )}
                Deactivate
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
