"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, Copy, Loader2 } from "lucide-react";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { Button } from "../ui/button";
import { Alert } from "../ui/alert";
import { roleLabel } from "./status";
import { createStaffUser, type PrivilegedRole } from "@/lib/api/users";
import { ApiError } from "@/lib/api-client";

const schema = z.object({
  email: z.string().min(1, "Email address is required").email("Enter a valid email address"),
  initialRole: z.enum(["", "CONTENT_EDITOR", "ADMINISTRATOR", "SUPER_ADMINISTRATOR"]),
});
type FormValues = z.infer<typeof schema>;

// A temporary password the admin must hand the new staff member out of
// band (there's no invented delivery channel here — see the "never invent
// ... a credential" rule). Generated client-side with the Web Crypto RNG
// rather than asking the admin to type one, since a hand-typed "temporary"
// password tends to be weak and reused.
const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

function generateTemporaryPassword(length = 20): string {
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (v) => PASSWORD_ALPHABET[v % PASSWORD_ALPHABET.length]).join("");
}

export function CreateStaffUserForm({ onCreated }: { onCreated: () => void }) {
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [created, setCreated] = useState<{
    email: string;
    temporaryPassword: string;
    emailDelivered: boolean;
  } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { initialRole: "" } });

  async function copyPassword(password: string) {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(password);
      setCopyFailed(false);
    } catch {
      // Blocked outside a secure context, or denied by the browser. The text is
      // still on screen, so say how to get it rather than failing silently.
      setCopied(null);
      setCopyFailed(true);
    }
  }

  async function onSubmit(values: FormValues) {
    setStatus("loading");
    const temporaryPassword = generateTemporaryPassword();
    try {
      const result = await createStaffUser({
        email: values.email,
        temporaryPassword,
        initialRole: values.initialRole ? (values.initialRole as PrivilegedRole) : undefined,
      });
      setCreated({ email: values.email, temporaryPassword, emailDelivered: result.emailDelivered });
      setStatus("idle");
    } catch (error) {
      setStatus("error");
      if (!(error instanceof ApiError)) throw error;
    }
  }

  if (created) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="success">Account created for {created.email}.</Alert>
        {!created.emailDelivered && (
          <Alert variant="error">
            The verification email couldn&apos;t be sent. The account was still created — share the temporary
            password below directly, or ask them to use &quot;Forgot password&quot; once their email delivery
            issue is resolved.
          </Alert>
        )}
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium text-stone-800">Temporary password</p>
          <p className="text-xs text-stone-500">
            Share this with them directly — it won&apos;t be shown again. They&apos;ll need it to sign in and set up
            two-factor authentication.
          </p>
          <div className="flex items-start gap-2 rounded-sm border border-stone-300 bg-stone-50 px-3.5 py-2.5">
            <code className="flex-1 break-all text-sm text-stone-900">{created.temporaryPassword}</code>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={copied === created.temporaryPassword ? "Temporary password copied" : "Copy temporary password"}
              onClick={() => void copyPassword(created.temporaryPassword)}
            >
              {copied === created.temporaryPassword ? (
                <Check aria-hidden="true" className="size-4 text-success" />
              ) : (
                <Copy aria-hidden="true" className="size-4" />
              )}
            </Button>
          </div>
          {copied === created.temporaryPassword && (
            <p role="status" className="text-xs text-success">
              Copied to the clipboard.
            </p>
          )}
          {copyFailed && (
            <p role="alert" className="text-xs text-error">
              Your browser blocked the clipboard. Select the password and copy it manually.
            </p>
          )}
        </div>
        <Button type="button" onClick={onCreated} className="justify-center">
          Done
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="flex flex-col gap-5">
      {status === "error" && <Alert variant="error">Couldn&apos;t create this account. The email may already be in use.</Alert>}

      <Input label="Email address" type="email" error={errors.email?.message} {...register("email")} />

      <Select
        label="Initial role (optional)"
        error={errors.initialRole?.message}
        options={[
          { value: "", label: "No role yet" },
          { value: "CONTENT_EDITOR", label: roleLabel("CONTENT_EDITOR") },
          { value: "ADMINISTRATOR", label: roleLabel("ADMINISTRATOR") },
          { value: "SUPER_ADMINISTRATOR", label: roleLabel("SUPER_ADMINISTRATOR") },
        ]}
        {...register("initialRole")}
      />

      <Button type="submit" disabled={status === "loading"} className="justify-center">
        {status === "loading" && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
        Create account
      </Button>
    </form>
  );
}
