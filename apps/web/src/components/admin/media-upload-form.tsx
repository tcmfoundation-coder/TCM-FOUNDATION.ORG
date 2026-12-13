"use client";

import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Upload } from "lucide-react";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Alert } from "../ui/alert";
import { uploadMedia } from "@/lib/api/media";
import { ApiError } from "@/lib/api-client";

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
  onSubmit: () => Promise<void>;
  onCancel: () => void;
}

export function MediaUploadForm({ onSubmit, onCancel }: MediaUploadFormProps) {
  const fileId = useId();
  const fileErrorId = `${fileId}-error`;
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(mediaUploadSchema),
  });

  const selectedFile = watch("file")?.[0];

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
    setStatus("loading");
    setErrorMessage(null);
    try {
      await uploadMedia(data.file, data.altText);
      await onSubmit();
    } catch (error) {
      setStatus("error");
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("An unexpected error occurred");
      }
    } finally {
      if (status !== "error") {
        setStatus("idle");
      }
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
          aria-required="true"
          aria-invalid={errors.file ? true : undefined}
          aria-describedby={errors.file ? fileErrorId : undefined}
          accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,video/mp4,video/webm,video/quicktime"
          {...register("file")}
          className="w-full text-sm text-stone-600 file:mr-4 file:rounded-sm file:border-0 file:bg-brand-50 file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-brand-700 hover:file:bg-brand-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        />
        {errors.file && (
          <p id={fileErrorId} role="alert" className="flex items-start gap-1.5 text-xs text-error">
            {errors.file.message}
          </p>
        )}
      </div>

      {previewUrl && (
        <div className="flex flex-col gap-2">
          {/* Not a <label>: a preview image is not a control to name. */}
          <p className="text-sm font-medium text-stone-800">Preview</p>
          {/* The preview is a blob: object URL of the file the writer just
              picked — there is nothing for next/image to fetch or optimize. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={selectedFile ? `Preview of ${selectedFile.name}` : "Preview of the selected file"}
            className="size-32 rounded-sm border border-stone-200 object-cover"
          />
        </div>
      )}

      <Input
        label="Alt text"
        required
        error={errors.altText?.message}
        {...register("altText")}
        hint="Describe the image for someone who cannot see it — screen readers read this aloud."
      />

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={status === "loading"}>
          Cancel
        </Button>
        <Button type="submit" disabled={status === "loading"} className="justify-center">
          {status === "loading" && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          {status === "idle" && <Upload aria-hidden="true" className="size-4" />}
          Upload file
        </Button>
      </div>
    </form>
  );
}
