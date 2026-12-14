"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, FileText, Loader2, Upload, Video, X } from "lucide-react";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Alert } from "../ui/alert";
import { ProgressBar } from "../ui/progress-bar";
import { uploadMedia, type Media } from "@/lib/api/media";
import { formatBytes } from "@/lib/api/media-ref";
import { ApiError } from "@/lib/api-client";
import {
  CATEGORY_LABELS,
  MEDIA_SIZE_LIMITS,
  categoryOf,
  formatSizeLimit,
  validateMediaFile,
} from "@/lib/media-limits";

// A native file input's registered onChange gives react-hook-form a
// FileList, not a single File — validate the FileList and transform it to
// the single File the rest of the form (and the upload call) needs.
//
// The check is a function body rather than `z.instanceof(FileList)` because
// this module is also evaluated on the server while the page is rendered, and
// `FileList` is a browser-only global: naming it during module evaluation
// throws a ReferenceError and takes the whole route down with a 500. `typeof`
// is safe against an undeclared global, and the predicate only ever runs in
// the browser anyway — nothing outside the browser can produce a FileList.
function isFileList(value: unknown): value is FileList {
  return typeof FileList !== "undefined" && value instanceof FileList;
}

const mediaUploadSchema = z.object({
  file: z
    .custom<FileList>(isFileList, { message: "File is required" })
    .refine((list) => list.length > 0, { message: "File is required" })
    .transform((list) => list[0]),
  altText: z.string().min(1, "Alt text is required for accessibility"),
});

type FormInput = z.input<typeof mediaUploadSchema>;
type FormOutput = z.output<typeof mediaUploadSchema>;

interface MediaUploadFormProps {
  /** Called only once the file is safely stored, with the new record. */
  onSubmit: (media: Media) => Promise<void>;
  onCancel: () => void;
}

export function MediaUploadForm({ onSubmit, onCancel }: MediaUploadFormProps) {
  const fileId = useId();
  const fileErrorId = `${fileId}-error`;
  const [status, setStatus] = useState<"idle" | "uploading" | "done">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  // Enter inside the alt-text field can submit a form whose button is already
  // busy. A ref, not state: the guard has to hold on the same tick, and a
  // second send of the same bytes leaves an unreferenced row in the library.
  const inFlight = useRef(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(mediaUploadSchema),
  });

  const selectedFile = watch("file")?.[0];
  // Size and extension are worth catching here — a doomed 40MB file should not
  // spend a minute of the admin's upload bandwidth. The bytes themselves are the
  // server's business: a browser's claimed type is a claim, not a fact.
  const fileProblem = selectedFile ? validateMediaFile(selectedFile) : null;
  const category = selectedFile ? categoryOf(selectedFile) : null;
  const uploading = status === "uploading";

  useEffect(() => {
    if (!selectedFile || !selectedFile.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  async function handleFormSubmit(data: FormOutput) {
    if (inFlight.current) return;
    const invalid = validateMediaFile(data.file);
    if (invalid) {
      setErrorMessage(invalid);
      return;
    }
    inFlight.current = true;
    setStatus("uploading");
    setErrorMessage(null);
    setProgress(0);
    try {
      const media = await uploadMedia(data.file, data.altText, (fraction) =>
        setProgress(fraction === null ? null : Math.round(fraction * 100)),
      );
      setStatus("done");
      await onSubmit(media);
    } catch (error) {
      setStatus("idle");
      setErrorMessage(
        error instanceof ApiError ? error.message : "An unexpected error occurred",
      );
    } finally {
      inFlight.current = false;
      setProgress(null);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(handleFormSubmit)(e)} className="flex flex-col gap-5" noValidate>
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={fileId} className="text-sm font-medium text-stone-800">
          File
          <span aria-hidden="true" className="ml-0.5 text-error">
            *
          </span>
        </label>
        <input
          id={fileId}
          type="file"
          required
          disabled={uploading}
          aria-required="true"
          aria-invalid={errors.file || fileProblem ? true : undefined}
          aria-describedby={errors.file ? fileErrorId : undefined}
          accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,video/mp4,video/webm,video/quicktime"
          {...register("file")}
          className="w-full text-sm text-stone-600 file:mr-4 file:rounded-sm file:border-0 file:bg-brand-50 file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-brand-700 hover:file:bg-brand-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        />
        {errors.file ? (
          <p id={fileErrorId} role="alert" className="flex items-start gap-1.5 text-xs text-error">
            {errors.file.message}
          </p>
        ) : fileProblem ? (
          <p role="alert" className="text-xs text-error">
            {fileProblem}
          </p>
        ) : (
          category && (
            <p className="text-xs text-stone-500">
              {CATEGORY_LABELS[category]} — up to {formatSizeLimit(MEDIA_SIZE_LIMITS[category])}
            </p>
          )
        )}
      </div>

      {selectedFile &&
        (previewUrl ? (
          <div className="flex flex-col gap-2">
            {/* Not a <label>: a preview image is not a control to name. */}
            <p className="text-sm font-medium text-stone-800">Preview</p>
            {/* The preview is a blob: object URL of the file the writer just
                picked — there is nothing for next/image to fetch or optimize. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={`Preview of ${selectedFile.name}`}
              className="size-32 rounded-sm border border-stone-200 object-cover"
            />
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-sm border border-stone-200 bg-stone-50 p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-sm border border-stone-200 bg-white text-stone-500">
              {category === "VIDEO" ? (
                <Video aria-hidden="true" className="size-5" />
              ) : (
                <FileText aria-hidden="true" className="size-5" />
              )}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-stone-800">{selectedFile.name}</p>
              <p className="text-xs tabular-nums text-stone-500">{formatBytes(selectedFile.size)}</p>
            </div>
          </div>
        ))}

      <Input
        label="Alt text"
        required
        error={errors.altText?.message}
        disabled={uploading}
        {...register("altText")}
        hint="Describe the image for someone who cannot see it — screen readers read this aloud."
      />

      {uploading && <ProgressBar value={progress} label="Uploading file" />}

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={uploading}>
          {status === "done" ? <Check aria-hidden="true" className="size-4" /> : <X aria-hidden="true" className="size-4" />}
          {status === "done" ? "Done" : "Cancel"}
        </Button>
        <Button
          type="submit"
          disabled={uploading || status === "done" || fileProblem !== null}
          className="justify-center"
        >
          {uploading && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          {!uploading && status !== "done" && <Upload aria-hidden="true" className="size-4" />}
          {status === "done"
            ? "Uploaded"
            : uploading
              ? progress === null
                ? "Uploading…"
                : `Uploading ${progress}%`
              : "Upload file"}
        </Button>
      </div>
    </form>
  );
}
