"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Alert } from "../ui/alert";
import { type Media } from "@/lib/api/media";
import { ApiError } from "@/lib/api-client";

const mediaEditSchema = z.object({
  altText: z.string().min(1, "Alt text is required for accessibility"),
});

type FormData = z.infer<typeof mediaEditSchema>;

interface MediaEditFormProps {
  media: Media;
  onSubmit: (data: { altText: string }) => Promise<void>;
  onCancel: () => void;
}

export function MediaEditForm({ media, onSubmit, onCancel }: MediaEditFormProps) {
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
    setStatus("loading");
    setErrorMessage(null);
    try {
      await onSubmit({ altText: data.altText });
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

      {media.type === "IMAGE" && (
        <div className="flex flex-col gap-2">
          {/* Not a <label>: nothing here is a control to name. */}
          <p className="text-sm font-medium text-stone-800">Preview</p>
          {/* A Cloudinary URL is known only at runtime, and a 128px preview
              gains nothing from next/image's raster pipeline. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={media.secureUrl}
            alt={`Current preview: ${media.altText}`}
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
          Save changes
        </Button>
      </div>
    </form>
  );
}
