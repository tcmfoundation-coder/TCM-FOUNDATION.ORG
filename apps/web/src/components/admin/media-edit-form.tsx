"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, RefreshCw } from "lucide-react";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Alert } from "../ui/alert";
import { ProgressBar } from "../ui/progress-bar";
import { mediaFileUrl, replaceMediaFile, type Media } from "@/lib/api/media";
import { ApiError } from "@/lib/api-client";
import { validateMediaFile } from "@/lib/media-limits";

const mediaEditSchema = z.object({
  altText: z.string().min(1, "Alt text is required for accessibility"),
});

type FormData = z.infer<typeof mediaEditSchema>;

interface MediaEditFormProps {
  media: Media;
  onSubmit: (data: { altText: string }) => Promise<void>;
  onCancel: () => void;
  /** After a file swap, so the list can show the new size and name. */
  onReplaced: () => Promise<void>;
}

export function MediaEditForm({ media, onSubmit, onCancel, onReplaced }: MediaEditFormProps) {
  const [status, setStatus] = useState<"idle" | "loading">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [replacement, setReplacement] = useState<File | null>(null);
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [replaceStatus, setReplaceStatus] = useState<"idle" | "uploading">("idle");
  const [progress, setProgress] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Both actions write to the same row; running them concurrently could report
  // success for whichever finished first while the other was still mid-flight.
  const busy = status === "loading" || replaceStatus === "uploading";

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(mediaEditSchema),
    defaultValues: {
      altText: media.altText,
    },
  });

  async function handleFormSubmit(data: FormData) {
    if (busy) return;
    setStatus("loading");
    setErrorMessage(null);
    try {
      await onSubmit({ altText: data.altText });
      setStatus("idle");
    } catch (error) {
      setStatus("idle");
      setErrorMessage(
        error instanceof ApiError ? error.message : "An unexpected error occurred",
      );
    }
  }

  function pickReplacement(file: File | undefined) {
    if (!file) return;
    const problem = validateMediaFile(file, [media.type]);
    if (problem) {
      setReplacement(null);
      setReplaceError(problem);
      return;
    }
    setReplaceError(null);
    setReplacement(file);
  }

  async function handleReplace() {
    if (!replacement || busy) return;
    setReplaceStatus("uploading");
    setReplaceError(null);
    setProgress(0);
    try {
      await replaceMediaFile(media.id, replacement, (fraction) =>
        setProgress(fraction === null ? null : Math.round(fraction * 100)),
      );
      setReplacement(null);
      await onReplaced();
    } catch (error) {
      setReplaceError(
        error instanceof ApiError ? error.message : "Couldn’t replace the file. Please try again.",
      );
    } finally {
      setReplaceStatus("idle");
      setProgress(null);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(handleFormSubmit)(e)} className="flex flex-col gap-5" noValidate>
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      <div className="flex flex-col gap-2">
        {/* Not a <label>: nothing here is a control to name. */}
        <p className="text-sm font-medium text-stone-800">Current file</p>
        <div className="flex items-center gap-3">
          {media.type === "IMAGE" ? (
            // The library address is withheld for privately stored rows; this one
            // is public, so it goes to the CDN directly and stays cacheable.
            // eslint-disable-next-line @next/next/no-img-element -- runtime Cloudinary URL, not a build-time asset
            <img
              src={media.secureUrl ?? mediaFileUrl(media.id)}
              alt={`Current preview: ${media.altText}`}
              className="size-24 shrink-0 rounded-sm border border-stone-200 object-cover"
            />
          ) : (
            <span className="flex size-24 shrink-0 items-center justify-center rounded-sm border border-stone-200 bg-stone-50 text-xs text-stone-500">
              {media.type}
            </span>
          )}
          <div className="min-w-0 text-xs text-stone-500">
            <p className="truncate font-mono text-stone-700">{media.filename ?? media.cloudinaryPublicId}</p>
            <p className="tabular-nums">
              {media.mimeType ?? "unknown type"}
              {media.sizeBytes ? ` · ${Math.round(media.sizeBytes / 1024)} KB` : ""}
            </p>
            <a
              href={mediaFileUrl(media.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-700 hover:text-brand-800"
            >
              Open in a new tab
            </a>
          </div>
        </div>
      </div>

      <Input
        label="Alt text"
        required
        error={errors.altText?.message}
        disabled={busy}
        {...register("altText")}
        hint="Describe the image for someone who cannot see it — screen readers read this aloud."
      />

      <div className="flex flex-col gap-2 rounded-sm border border-stone-200 bg-stone-50 p-4">
        <p className="text-sm font-medium text-stone-800">Replace file</p>
        <p className="text-xs text-stone-500">
          New bytes take this record’s address, so every page already using it shows the
          replacement without any further editing. Must stay a {media.type.toLowerCase()}.
        </p>
        {replaceError && (
          <Alert variant="error">{replaceError}</Alert>
        )}
        <input
          ref={fileRef}
          type="file"
          accept={media.type === "IMAGE" ? "image/*" : media.type === "DOCUMENT" ? ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "video/*"}
          disabled={busy}
          onChange={(e) => pickReplacement(e.target.files?.[0])}
          aria-label={`Replacement file for ${media.altText}`}
          className="w-full text-sm text-stone-600 file:mr-4 file:rounded-sm file:border-0 file:bg-white file:px-4 file:py-2 file:text-sm file:font-medium file:text-stone-700 file:hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        />
        {replacement && (
          <p className="text-xs text-stone-600">
            Selected: <span className="font-medium text-stone-800">{replacement.name}</span>
          </p>
        )}
        {replaceStatus === "uploading" && <ProgressBar value={progress} label="Replacing file" />}
        <div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!replacement || busy}
            onClick={() => void handleReplace()}
          >
            {replaceStatus === "uploading" ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <RefreshCw aria-hidden="true" className="size-4" />
            )}
            {replaceStatus === "uploading" ? `Replacing ${progress ?? ""}…` : "Replace file"}
          </Button>
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy} className="justify-center">
          {status === "loading" && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          Save changes
        </Button>
      </div>
    </form>
  );
}
