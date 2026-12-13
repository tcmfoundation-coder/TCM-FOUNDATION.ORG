"use client";

import { useState } from "react";
import { Eye, Pencil, Plus, Power, PowerOff, Trash2 } from "lucide-react";
import { Button } from "../ui/button";
import { Magnetic } from "../ui/magnetic";
import { Modal } from "../ui/modal";
import { DataTable, type Column } from "./data-table";
import { SearchFilterBar } from "./search-filter-bar";
import { ConfirmDialog } from "./confirm-dialog";
import { ErrorState } from "../ui/error-state";
import { ClientPagination } from "./client-pagination";
import { ListHeader } from "./list-header";
import { RowAction } from "./row-action";
import { showToast } from "../ui/toast";
import { ApiError } from "@/lib/api-client";
import { sortRows } from "@/lib/table-sort";

const PAGE_SIZE = 20;

/**
 * Fields that identify a row, checked in order. Used to name the row in a
 * confirmation dialog: "Delete this item?" makes it easy to approve the wrong
 * destructive action, "Delete «Ramadan wellness guide»?" does not.
 */
const LABEL_KEYS = ["title", "name", "question", "label", "term", "heading", "altText", "email", "slug"] as const;

function describeItem<T>(item: T): string | null {
  const record = item as Record<string, unknown>;
  for (const key of LABEL_KEYS) {
    const value = record?.[key];
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, 60);
  }
  return null;
}

/**
 * When a caller forgets to declare columns the table used to render a header
 * row with zero cells — a blank box that looked like "no data" rather than a
 * mistake. Deriving columns from the first row's scalar fields keeps the list
 * usable and searchable no matter what.
 */
function deriveColumns<T>(items: T[]): Column<T>[] {
  const first = items[0] as Record<string, unknown> | undefined;
  if (!first) return [];
  return Object.keys(first)
    .filter((key) => {
      const value = first[key];
      return value === null || ["string", "number", "boolean"].includes(typeof value);
    })
    .filter((key) => key !== "id")
    .slice(0, 5)
    .map((key) => ({
      key,
      label: key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()),
    }));
}

interface ContentListProps<T> {
  title: string;
  description: string;
  items: T[];
  loading: boolean;
  error: string | null;
  onLoad: () => Promise<void>;
  onEdit: (item: T) => void;
  /**
   * Omit when the collection has no page to open. A row action that does nothing
   * is worse than no row action: it teaches people to distrust the table.
   */
  onView?: (item: T) => void;
  onDelete: (item: T) => Promise<void>;
  /** Omit for collections with no publish state; the publish action is then absent. */
  onPublish?: (item: T, publish: boolean) => Promise<void>;
  /** Receives a `close` callback — call it after a successful submit or cancel. */
  createForm?: (close: () => void) => React.ReactNode;
  editForm?: React.ReactNode;
  columns?: Column<T>[];
  emptyTitle?: string;
  emptyDescription?: string;
  showPublishToggle?: boolean;
  /** Minimum table width for genuinely wide lists; unset means "fit the phone". */
  minWidth?: number;
  /**
   * False hides the row's View action. A preview button with nothing to preview
   * is a dead control, and some rows here have no public page at all.
   */
  canView?: (item: T) => boolean;
  /**
   * Singular of `title`, for button and dialog copy. Deriving it by dropping a
   * trailing "s" turns "Categories" into "Categorie", so callers with awkward
   * plurals override it.
   */
  singular?: string;
}

export function ContentList<T>({
  title,
  description,
  items,
  loading,
  error,
  onLoad,
  onEdit,
  onView,
  onDelete,
  onPublish,
  createForm,
  editForm,
  columns,
  emptyTitle = `No ${title.toLowerCase()} yet`,
  emptyDescription = "Create your first item to get started.",
  showPublishToggle = true,
  minWidth,
  canView,
  singular,
}: ContentListProps<T>) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; item: T | null }>({
    open: false,
    item: null,
  });
  const [publishDialog, setPublishDialog] = useState<{ open: boolean; item: T | null; publish: boolean }>({
    open: false,
    item: null,
    publish: true,
  });
  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [editFormOpen, setEditFormOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const tableColumns = columns?.length ? columns : deriveColumns(items);
  const singularLabel = singular ?? title.replace(/s$/, "");
  const noun = singularLabel.toLowerCase();
  const canPublish = showPublishToggle && Boolean(onPublish);

  // "Edit this row" is unhelpful when a screen reader has just read five rows of
  // the same list; naming the row removes the ambiguity.
  function nameRow(item: T): string {
    const label = describeItem(item);
    return label ? `“${label}”` : `this ${noun}`;
  }

  function matchesSearch(item: T): boolean {
    if (!searchQuery.trim()) return true;
    const needle = searchQuery.trim().toLowerCase();
    // Searching only the declared columns meant a row could exist on screen and
    // still be "not found"; every scalar field is fair game.
    const candidates = tableColumns.length
      ? tableColumns.map((col) => (item as Record<string, unknown>)[col.key])
      : Object.values(item as Record<string, unknown>);
    return candidates.some(
      (value) => value != null && ["string", "number", "boolean"].includes(typeof value) &&
        String(value).toLowerCase().includes(needle),
    );
  }

  const filteredItems = items.filter((item) => {
    const isPublished = (item as { isPublished?: boolean }).isPublished;
    const matchesStatus =
      !canPublish ||
      filterStatus === "" ||
      (filterStatus === "published" && isPublished) ||
      (filterStatus === "draft" && !isPublished);
    return matchesSearch(item) && matchesStatus;
  });

  // Sorting was declared on columns across every list but never wired: the
  // header had an onClick with no handler, so it looked interactive and did
  // nothing. Doing it here gives all twelve lists working sorts at once.
  const sortedItems = sortKey ? sortRows(filteredItems, sortKey, sortDirection) : filteredItems;

  const totalPages = Math.max(1, Math.ceil(sortedItems.length / PAGE_SIZE));

  // Reset to page 1 when the search/filter changes, computed during render
  // (React's documented pattern for this) rather than in a useEffect.
  const [prevFilterKey, setPrevFilterKey] = useState(`${searchQuery}:${filterStatus}:${sortKey}`);
  const filterKey = `${searchQuery}:${filterStatus}:${sortKey}`;
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const currentPage = Math.min(page, totalPages);
  const pagedItems = sortedItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const searching = searchQuery.trim().length > 0 || filterStatus !== "";

  async function handleDelete(item: T) {
    try {
      setActionLoading(true);
      await onDelete(item);
      setDeleteDialog({ open: false, item: null });
      showToast(`${title} deleted.`, "success");
      await onLoad();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Couldn't delete this item. Please try again.", "error");
    } finally {
      setActionLoading(false);
    }
  }

  async function handlePublish(item: T, publish: boolean) {
    try {
      setActionLoading(true);
      await onPublish?.(item, publish);
      setPublishDialog({ open: false, item: null, publish: true });
      showToast(publish ? "Published." : `Moved back to draft.`, "success");
      await onLoad();
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : `Couldn't ${publish ? "publish" : "unpublish"} this item. Please try again.`,
        "error",
      );
    } finally {
      setActionLoading(false);
    }
  }

  function handleEdit(item: T) {
    onEdit(item);
    setEditFormOpen(true);
  }

  const deleteTarget = deleteDialog.item ? describeItem(deleteDialog.item) : null;

  return (
    <div className="flex flex-col gap-5">
      <ListHeader description={description}>
        {createForm && (
          <Magnetic>
            <Button onClick={() => setCreateFormOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              Add {singularLabel}
            </Button>
          </Magnetic>
        )}
      </ListHeader>

      {error ? (
        <div role="alert">
          <ErrorState title={`Couldn't load ${title.toLowerCase()}`} description={error} onRetry={() => void onLoad()} />
        </div>
      ) : (
        <>
          <SearchFilterBar
            searchLabel={`Search ${title}`}
            searchPlaceholder={`Search ${title.toLowerCase()}…`}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            filters={
              canPublish
                ? [
                    {
                      key: "status",
                      label: "Status",
                      options: [
                        { value: "published", label: "Published" },
                        { value: "draft", label: "Draft" },
                      ],
                      value: filterStatus,
                      onChange: setFilterStatus,
                    },
                  ]
                : []
            }
            onClearFilters={() => {
              setSearchQuery("");
              setFilterStatus("");
            }}
          />

          <DataTable
            columns={tableColumns}
            data={pagedItems}
            loading={loading}
            empty={!loading && filteredItems.length === 0}
            emptyTitle={searching ? `No ${title.toLowerCase()} match your filters` : emptyTitle}
            emptyDescription={
              searching
                ? "Try a different search term, or clear the filters to see everything again."
                : emptyDescription
            }
            emptyAction={
              searching ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setFilterStatus("");
                  }}
                >
                  Clear filters
                </Button>
              ) : createForm ? (
                <Button onClick={() => setCreateFormOpen(true)} size="sm">
                  <Plus className="size-4" aria-hidden="true" />
                  Add {singularLabel}
                </Button>
              ) : undefined
            }
            caption={`${title} — ${filteredItems.length} ${filteredItems.length === 1 ? "row" : "rows"}`}
            minWidth={minWidth}
            sortKey={sortKey ?? undefined}
            sortDirection={sortDirection}
            onSort={(key, direction) => {
              setSortKey(key);
              setSortDirection(direction);
            }}
            rangeLabel={
              filteredItems.length
                ? `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filteredItems.length)} of ${filteredItems.length}`
                : undefined
            }
            rowActions={(item) => (
              <>
                {onView && canView?.(item) !== false && (
                  <RowAction
                    icon={Eye}
                    label={`View ${nameRow(item)}`}
                    onClick={() => onView(item)}
                  />
                )}
                <RowAction icon={Pencil} label={`Edit ${nameRow(item)}`} onClick={() => handleEdit(item)} />
                {canPublish && (
                  <RowAction
                    icon={(item as { isPublished?: boolean }).isPublished ? PowerOff : Power}
                    label={
                      (item as { isPublished?: boolean }).isPublished
                        ? `Move to draft`
                        : `Publish`
                    }
                    onClick={() =>
                      setPublishDialog({
                        open: true,
                        item,
                        publish: !(item as { isPublished?: boolean }).isPublished,
                      })
                    }
                  />
                )}
                <RowAction
                  icon={Trash2}
                  label={`Delete ${nameRow(item)}`}
                  variant="danger"
                  onClick={() => setDeleteDialog({ open: true, item })}
                />
              </>
            )}
          />

          {!loading && (
            <ClientPagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setPage}
              totalItems={filteredItems.length}
              pageSize={PAGE_SIZE}
            />
          )}
        </>
      )}

      {createForm && (
        <Modal
          open={createFormOpen}
          onClose={() => setCreateFormOpen(false)}
          title={`Add ${singularLabel}`}
          size="lg"
        >
          {createForm(() => setCreateFormOpen(false))}
        </Modal>
      )}

      {editForm && (
        <Modal open={editFormOpen} onClose={() => setEditFormOpen(false)} title={`Edit ${singularLabel}`} size="lg">
          {editForm}
        </Modal>
      )}

      <ConfirmDialog
        open={deleteDialog.open}
        onClose={() => setDeleteDialog({ open: false, item: null })}
        onConfirm={() => deleteDialog.item && handleDelete(deleteDialog.item)}
        title="Delete permanently?"
        message={
          deleteTarget
            ? `“${deleteTarget}” will be removed. This cannot be undone.`
            : `This ${noun} will be removed. This cannot be undone.`
        }
        confirmLabel="Delete"
        variant="danger"
        loading={actionLoading}
      />

      <ConfirmDialog
        open={publishDialog.open}
        onClose={() => setPublishDialog({ open: false, item: null, publish: true })}
        onConfirm={() => publishDialog.item && handlePublish(publishDialog.item, publishDialog.publish)}
        title={publishDialog.publish ? "Publish this item?" : "Move this item back to draft?"}
        message={
          publishDialog.publish
            ? "It becomes visible on the public site immediately."
            : "Visitors will no longer be able to reach it on the public site."
        }
        confirmLabel={publishDialog.publish ? "Publish" : "Move to draft"}
        loading={actionLoading}
      />
    </div>
  );
}
