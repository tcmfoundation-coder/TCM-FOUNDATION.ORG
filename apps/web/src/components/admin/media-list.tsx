"use client";

import { useState, useEffect } from "react";
import { Upload, Edit, Trash2, Eye, Download, FileText, Video, ImageOff } from "lucide-react";
import { Button } from "../ui/button";
import { DataTable, Column } from "./data-table";
import { SearchFilterBar } from "./search-filter-bar";
import { ConfirmDialog } from "./confirm-dialog";
import { ErrorState } from "../ui/error-state";
import { Modal } from "../ui/modal";
import { ListHeader } from "./list-header";
import { RowAction } from "./row-action";
import { showToast } from "../ui/toast";
import { MediaUploadForm } from "./media-upload-form";
import { MediaEditForm } from "./media-edit-form";
import {
  listMedia,
  deleteMedia,
  updateMedia,
  mediaFileUrl,
  formatBytes,
  type Media,
} from "@/lib/api/media";
import { ApiError } from "@/lib/api-client";
import { sortRows } from "@/lib/table-sort";

/**
 * 48px preview for an image row.
 *
 * A public image loads straight from the CDN, which is cacheable and does not
 * put the API in the path of every thumbnail on the page. `onError` matters:
 * a stored address that has stopped resolving used to leave a browser-drawn
 * broken-image glyph in the middle of the table, which reads as a data problem
 * rather than a delivery one.
 */
function MediaThumb({ row }: { row: Media }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="flex size-12 shrink-0 items-center justify-center rounded-sm border border-stone-200 bg-stone-50 text-stone-400">
        <ImageOff aria-hidden="true" className="size-5" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- runtime URL, and a 48px thumbnail gains nothing from next/image
    <img
      src={row.secureUrl ?? mediaFileUrl(row.id)}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="size-12 shrink-0 rounded-sm border border-stone-200 bg-stone-50 object-cover"
    />
  );
}

export function MediaList() {
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingMedia, setEditingMedia] = useState<Media | null>(null);
  const [uploadFormOpen, setUploadFormOpen] = useState(false);
  const [editFormOpen, setEditFormOpen] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; item: Media | null }>({
    open: false,
    item: null,
  });
  const [actionLoading, setActionLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    // `loadMedia` is also the error state's retry action below; its setState
    // calls only ever run after an `await`, never synchronously during this
    // effect, so there is no render cascade despite the rule's shared-function
    // heuristic. The empty deps are deliberate: the type filter is applied
    // client-side below, so refetching on every keystroke would be waste.
    loadMedia();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadMedia() {
    try {
      setLoading(true);
      setError(null);
      const response = await listMedia({
        take: 100,
        type: (filterType as Media["type"]) || undefined,
      });
      setMedia(response.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load media");
      console.error("Media load error:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(uploaded: Media) {
    setUploadFormOpen(false);
    await loadMedia();
    showToast(`“${uploaded.filename ?? uploaded.altText}” is in the library.`, "success");
  }

  async function handleUpdate(data: { altText: string }) {
    if (!editingMedia) return;
    try {
      await updateMedia(editingMedia.id, data);
      setEditingMedia(null);
      setEditFormOpen(false);
      await loadMedia();
      showToast("Alt text updated.", "success");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Couldn't update this file. Please try again.",
        "error",
      );
    }
  }

  async function handleReplaceFile() {
    // The swap already happened inside the form; the list only needs the new
    // size and name, so a refetch is the whole job.
    await loadMedia();
    showToast("File replaced.", "success");
  }

  async function handleDelete(mediaItem: Media) {
    try {
      setActionLoading(true);
      const result = await deleteMedia(mediaItem.id);
      setDeleteDialog({ open: false, item: null });
      await loadMedia();
      // The record and the stored bytes can disagree: deleting the row always
      // succeeds, but the provider call can fail, and that leaves a file nobody
      // can reach from the app while it is still being billed.
      if (result.storageRemoved) {
        showToast(`“${mediaItem.altText}” has been deleted.`, "success");
      } else {
        showToast(
          `“${mediaItem.altText}” was removed from the library, but the storage account still holds the file and needs clearing up by hand.`,
          "warning",
        );
      }
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Couldn't delete this file. Please try again.",
        "error",
      );
      setDeleteDialog({ open: false, item: null });
    } finally {
      setActionLoading(false);
    }
  }

  function handleEdit(mediaItem: Media) {
    setEditingMedia(mediaItem);
    setEditFormOpen(true);
  }

  function handleView(mediaItem: Media) {
    // The app's own preview route, never the stored address: documents and
    // videos are uploaded privately and answer 401 when opened directly.
    window.open(mediaFileUrl(mediaItem.id), "_blank", "noopener,noreferrer");
  }

  function handleDownload(mediaItem: Media) {
    // Same-origin: /api-proxy rewrites to the API (next.config.ts), which
    // streams the file from Cloudinary itself and sets Content-Disposition
    // (cookies ride along automatically, same as any other /api-proxy
    // request) — see MediaController.download. Not a direct link to the
    // Cloudinary URL: that relied on the browser's `download` attribute
    // (ignored cross-origin) and, before that, a hand-built Cloudinary URL
    // flag that broke in production.
    const link = document.createElement("a");
    link.href = `/api-proxy/media/${mediaItem.id}/download`;
    link.click();
  }

  const filteredMedia = media.filter((item) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      item.altText.toLowerCase().includes(query) ||
      (item.filename ?? "").toLowerCase().includes(query) ||
      item.cloudinaryPublicId.toLowerCase().includes(query);
    const matchesType = !filterType || item.type === filterType;
    return matchesSearch && matchesType;
  });

  const rows = sortKey ? sortRows(filteredMedia, sortKey, sortDirection) : filteredMedia;

  const hasFilters = searchQuery.trim() !== "" || filterType !== "";

  const columns: Column<Media>[] = [
    {
      key: "altText",
      label: "Alt text",
      sortable: true,
      render: (value, row) => (
        <div className="min-w-0">
          <p className="break-words font-medium text-stone-900">{row.altText}</p>
          <p className="truncate font-mono text-xs text-stone-500">{row.filename ?? row.cloudinaryPublicId}</p>
        </div>
      ),
    },
    {
      key: "type",
      label: "File",
      sortable: true,
      render: (_value, row) => {
        // Size and MIME are what tell an admin whether this is the 4MB hero or
        // the 300KB version — the question the storage ID never answered.
        return (
          <span className="flex items-center gap-3 text-sm text-stone-600">
            {row.type === "IMAGE" ? (
              <MediaThumb row={row} />
            ) : (
              <span className="flex size-12 shrink-0 items-center justify-center rounded-sm border border-stone-200 bg-stone-50 text-stone-500">
                {row.type === "VIDEO" ? (
                  <Video aria-hidden="true" className="size-5" />
                ) : (
                  <FileText aria-hidden="true" className="size-5" />
                )}
              </span>
            )}
            <span className="min-w-0">
              <span className="block text-stone-800">
                {row.type === "IMAGE" ? "Image" : row.type === "VIDEO" ? "Video" : "Document"}
              </span>
              <span className="block text-xs tabular-nums text-stone-500">
                {row.mimeType ?? "—"} · {formatBytes(row.sizeBytes)}
              </span>
            </span>
          </span>
        );
      },
    },
    {
      key: "createdAt",
      label: "Uploaded",
      sortable: true,
      render: (value) => (
        <p className="whitespace-nowrap text-sm tabular-nums text-stone-600">
          {new Date(String(value)).toLocaleDateString()}
        </p>
      ),
    },
  ];

  if (error && !loading) {
    return <ErrorState title="Couldn't load media" description={error} onRetry={() => void loadMedia()} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <ListHeader description="Images and files used across the site. Alt text is what screen readers read and what search engines index, so every image needs one.">
        <Button onClick={() => setUploadFormOpen(true)}>
          <Upload aria-hidden="true" className="size-4" />
          Upload media
        </Button>
      </ListHeader>

      <SearchFilterBar
        searchLabel="Search media"
        searchPlaceholder="Search by alt text or file name..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        filters={[
          {
            key: "type",
            label: "Type",
            options: [
              { value: "IMAGE", label: "Images" },
              { value: "DOCUMENT", label: "Documents" },
              { value: "VIDEO", label: "Videos" },
            ],
            value: filterType,
            onChange: setFilterType,
          },
        ]}
        onClearFilters={() => {
          setSearchQuery("");
          setFilterType("");
        }}
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        caption="Media library files"
        minWidth={720}
        onSort={(key, direction) => {
          setSortKey(key);
          setSortDirection(direction);
        }}
        sortKey={sortKey ?? undefined}
        sortDirection={sortDirection}
        empty={!loading && rows.length === 0}
        emptyTitle={hasFilters ? "No media matches these filters" : "No media yet"}
        emptyDescription={
          hasFilters
            ? "Try a different search term or clear the type filter."
            : "Upload a file and it will appear here, ready to use in content forms."
        }
        emptyAction={
          hasFilters ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setFilterType("");
              }}
            >
              Clear filters
            </Button>
          ) : (
            <Button size="sm" onClick={() => setUploadFormOpen(true)}>
              <Upload aria-hidden="true" className="size-4" />
              Upload media
            </Button>
          )
        }
        rowActions={(item) => (
          <>
            <RowAction icon={Eye} label={`Open ${item.altText} in a new tab`} onClick={() => handleView(item)} />
            <RowAction icon={Download} label={`Download ${item.altText}`} onClick={() => handleDownload(item)} />
            <RowAction icon={Edit} label={`Edit alt text for ${item.altText}`} onClick={() => handleEdit(item)} />
            <RowAction
              icon={Trash2}
              variant="danger"
              label={`Delete ${item.altText}`}
              onClick={() => setDeleteDialog({ open: true, item })}
            />
          </>
        )}
      />

      <Modal open={uploadFormOpen} onClose={() => setUploadFormOpen(false)} title="Upload media">
        <MediaUploadForm onSubmit={handleUpload} onCancel={() => setUploadFormOpen(false)} />
      </Modal>

      <Modal
        open={editFormOpen}
        onClose={() => setEditFormOpen(false)}
        title="Edit media"
        key={editingMedia?.id}
      >
        {editingMedia && (
          <MediaEditForm
            media={editingMedia}
            onSubmit={handleUpdate}
            onReplaced={handleReplaceFile}
            onCancel={() => setEditFormOpen(false)}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={deleteDialog.open}
        onClose={() => setDeleteDialog({ open: false, item: null })}
        onConfirm={() => deleteDialog.item && handleDelete(deleteDialog.item)}
        title="Delete this file?"
        message={
          deleteDialog.item
            ? `“${deleteDialog.item.altText}” will be removed from the media library. Anything already showing it on the site may break. This can’t be undone.`
            : "This file will be removed from the media library. This can’t be undone."
        }
        confirmLabel="Delete file"
        variant="danger"
        loading={actionLoading}
      />
    </div>
  );
}
