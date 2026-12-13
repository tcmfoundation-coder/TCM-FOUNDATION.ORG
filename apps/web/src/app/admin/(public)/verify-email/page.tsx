import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { VerifyEmailForm } from "@/components/admin/verify-email-form";

export const metadata: Metadata = { title: "Verify Email" };

export default async function AdminVerifyEmailPage({ searchParams }: PageProps<"/admin/verify-email">) {
  const { token } = await searchParams;
  const verificationToken = typeof token === "string" ? token : undefined;

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-medium text-stone-900">Verify Your Email</h1>
        <p className="text-sm text-stone-600">
          Confirm that this address belongs to you to finish setting up your account.
        </p>
      </div>

      {verificationToken ? (
        <VerifyEmailForm token={verificationToken} />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3 rounded-sm border border-stone-200 bg-stone-50 p-4">
            <AlertCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-stone-500" />
            <p className="text-sm text-stone-700">
              This link is missing its verification token. Ask a TCM Foundation administrator to send
              the verification email again and use the link exactly as it was sent.
            </p>
          </div>
          <Link href="/admin/login" className="text-sm text-brand-700 hover:text-brand-800">
            Go to Sign In
          </Link>
        </div>
      )}
    </div>
  );
}
