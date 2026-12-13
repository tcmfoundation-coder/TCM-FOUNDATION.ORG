"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { Button } from "../ui/button";
import { Alert } from "../ui/alert";
import { MediaPicker } from "./media-picker";
import { type TeamMemberAdmin, type TeamMemberWriteInput } from "@/lib/api/team";
import type { MediaRef } from "@/lib/api/media-ref";
import { ApiError } from "@/lib/api-client";

const teamMemberSchema = z.object({
  kind: z.enum(["TEAM", "BOARD", "ADVISORY"]),
  name: z.string().min(1, "Name is required"),
  title: z.string().min(1, "Title is required"),
  bio: z.string().optional(),
});

type FormData = z.infer<typeof teamMemberSchema>;

const KIND_OPTIONS = [
  { value: "TEAM", label: "Team" },
  { value: "BOARD", label: "Board" },
  { value: "ADVISORY", label: "Advisory" },
];

interface TeamFormProps {
  member?: TeamMemberAdmin;
  onSubmit: (data: TeamMemberWriteInput) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

export function TeamForm({ member, onSubmit, onCancel, submitLabel = "Add Team Member" }: TeamFormProps) {
  const [status, setStatus] = useState<"idle" | "loading">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [photo, setPhoto] = useState<MediaRef | null>(member?.photo ?? null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(teamMemberSchema),
    defaultValues: member
      ? {
          kind: member.kind,
          name: member.name,
          title: member.title,
          bio: member.bio || "",
        }
      : {
          kind: "TEAM",
          name: "",
          title: "",
          bio: "",
        },
  });

  async function handleFormSubmit(data: FormData) {
    setStatus("loading");
    setErrorMessage(null);
    try {
      await onSubmit({ ...data, photoId: photo?.id ?? null });
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : "An unexpected error occurred",
      );
    } finally {
      // Always back to idle: a failed save must leave the form editable so the
      // writer can fix the cause and retry, with the Alert above as the record.
      setStatus("idle");
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => void handleSubmit(handleFormSubmit)(e)}
      className="flex flex-col gap-5"
    >
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      <Select
        label="Kind"
        error={errors.kind?.message}
        options={KIND_OPTIONS}
        {...register("kind")}
      />

      <MediaPicker label="Photo" value={photo} onChange={setPhoto} />

      <Input label="Name" required error={errors.name?.message} {...register("name")} />
      <Input label="Title" required error={errors.title?.message} {...register("title")} />
      <Textarea label="Bio" error={errors.bio?.message} {...register("bio")} rows={4} hint="Brief biography" />

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={status === "loading"}>
          Cancel
        </Button>
        <Button type="submit" disabled={status === "loading"} className="justify-center">
          {status === "loading" && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
