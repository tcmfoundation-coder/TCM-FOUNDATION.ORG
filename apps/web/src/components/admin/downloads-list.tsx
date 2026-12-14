"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { ContentList } from "./content-list";
import { DownloadForm } from "./download-form";
import {
  listDownloadsAdmin,
  deleteDownload,
  publishDownload,
  createDownload,
  updateDownload,
  type DownloadAdmin,
  type DownloadWriteInput,
} from "@/lib/api/downloads";
import { formatBytes } from "@/lib/api/media-ref";

export function DownloadsList() {
  const [downloads, setDownloads] = useState<DownloadAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingDownload, setEditingDownload] = useState<DownloadAdmin | null>(null);

  useEffect(() => {
    loadDownloads();
  }, []);

  async function loadDownloads() {
    try {
      setLoading(true);
      setError(null);
      const response = await listDownloadsAdmin({ take: 100 });
      setDownloads(response.items);
    } catch (err) {
      setError("Failed to load downloadable resources");
      console.error("Downloads load error:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(data: DownloadWriteInput) {
    await createDownload(data);
    await loadDownloads();
  }

  async function handleUpdate(data: DownloadWriteInput) {
    if (!editingDownload) return;
    await updateDownload(editingDownload.id, data);
    setEditingDownload(null);
    await loadDownloads();
  }

  async function handleDelete(download: DownloadAdmin) {
    await deleteDownload(download.id);
  }

  async function handlePublish(download: DownloadAdmin, publish: boolean) {
    await publishDownload(download.id, publish);
  }

  function handleView(download: DownloadAdmin) {
    if (!download.file) return;
    // The public file route, keyed by slug — the same address the website's own
    // download button uses. It authorizes the fetch server-side, then streams
    // the bytes with a Content-Disposition the browser honours. The stored
    // Cloudinary address is deliberately not in this API response, and even if
    // it were, a privately stored document answers 401 there.
    window.open(`/api-proxy/downloads/${download.slug}/file`, "_blank", "noopener,noreferrer");
  }

  function handleEdit(download: DownloadAdmin) {
    setEditingDownload(download);
  }

  return (
    <ContentList
      title="Downloads"
      singular="Download"
      description="Files visitors can open from the resources section of the site."
      canView={(download) => Boolean(download.file)}
      items={downloads}
      loading={loading}
      error={error}
      onLoad={loadDownloads}
      onEdit={handleEdit}
      onView={handleView}
      onDelete={handleDelete}
      onPublish={handlePublish}
      createForm={(close) => (
        <DownloadForm
          onSubmit={async (data) => {
            await handleCreate(data);
            close();
          }}
          onCancel={close}
        />
      )}
      editForm={
        editingDownload ? (
          <DownloadForm
            download={editingDownload}
            onSubmit={handleUpdate}
            onCancel={() => setEditingDownload(null)}
            submitLabel="Save changes"
          />
        ) : null
      }
      emptyTitle="No downloads yet"
      emptyDescription="Add a file and it appears under Resources → Downloads on the public site."
      columns={[
        {
          key: "title",
          label: "Title",
          sortable: true,
          render: (value, row) => (
            <div className="flex items-center gap-3">
              {row.bannerImage?.secureUrl ? (
                <Image
                  src={row.bannerImage.secureUrl}
                  alt=""
                  width={48}
                  height={30}
                  className="h-[30px] w-12 shrink-0 rounded-sm object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-[30px] w-12 shrink-0 items-center justify-center rounded-sm bg-stone-100 text-stone-400"
                >
                  <ImageIcon className="size-4" />
                </div>
              )}
              <div>
                <p className="font-medium text-stone-900">{row.title}</p>
                <p className="text-xs text-stone-500">{row.slug}</p>
              </div>
            </div>
          ),
        },
        {
          key: "file",
          label: "File",
          render: (_value, row) =>
            row.file ? (
              <span className="block min-w-0 text-sm text-stone-600">
                <span className="block truncate text-stone-800">
                  {row.file.filename ?? row.file.altText}
                </span>
                <span className="block text-xs tabular-nums text-stone-500">
                  {row.file.mimeType ?? "unknown"} · {formatBytes(row.file.sizeBytes)}
                </span>
              </span>
            ) : (
              <span className="text-sm text-error">No file attached</span>
            ),
        },
        {
          key: "isPublished",
          label: "Status",
          render: (value) => (
            <span className={value ? "text-sm text-brand-700" : "text-sm text-stone-500"}>
              {value ? "Published" : "Draft"}
            </span>
          ),
        },
        {
          key: "createdAt",
          label: "Created",
          render: (value) => (
            <p className="text-sm text-stone-600">{new Date(String(value)).toLocaleDateString()}</p>
          ),
        },
      ]}
    />
  );
}
