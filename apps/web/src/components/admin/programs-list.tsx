"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Plus, Edit, Eye, Trash2, Power, PowerOff } from "lucide-react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Modal } from "../ui/modal";
import { DataTable, Column } from "./data-table";
import { SearchFilterBar } from "./search-filter-bar";
import { ConfirmDialog } from "./confirm-dialog";
import { ProgramForm } from "./program-form";
import { ErrorState } from "../ui/error-state";
import { ListHeader } from "./list-header";
import { RowAction } from "./row-action";
import { ClientPagination } from "./client-pagination";
import { showToast } from "../ui/toast";
import {
  listProgramsAdmin,
  deleteProgram,
  publishProgram,
  createProgram,
  updateProgram,
  type ProgramAdmin,
  type ProgramWriteInput,
} from "@/lib/api/programs";
import { ApiError } from "@/lib/api-client";
import { sortRows } from "@/lib/table-sort";

const PAGE_SIZE = 20;

export function ProgramsList() {
  const router = useRouter();
  const [programs, setPrograms] = useState<ProgramAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; program: ProgramAdmin | null }>({
    open: false,
    program: null,
  });
  const [publishDialog, setPublishDialog] = useState<{ open: boolean; program: ProgramAdmin | null; publish: boolean }>({
    open: false,
    program: null,
    publish: true,
  });
  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [editFormOpen, setEditFormOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<ProgramAdmin | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    // Runs once: search, status and sorting are all applied client-side below,
    // so refetching when they change would only re-download the same rows.
    loadPrograms();
  }, []);

  async function loadPrograms() {
    try {
      setLoading(true);
      setError(null);
      const response = await listProgramsAdmin({ take: 100 });
      setPrograms(response.items);
    } catch (err) {
      setError("Failed to load programs");
      console.error("Programs load error:", err);
    } finally {
      setLoading(false);
    }
  }

  const filteredPrograms = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return programs.filter((program) => {
      const matchesSearch =
        !needle ||
        program.title.toLowerCase().includes(needle) ||
        program.description.toLowerCase().includes(needle);
      const matchesStatus =
        filterStatus === "" ||
        (filterStatus === "published" && program.isPublished) ||
        (filterStatus === "draft" && !program.isPublished);
      return matchesSearch && matchesStatus;
    });
  }, [programs, searchQuery, filterStatus]);

  const rows = sortKey ? sortRows(filteredPrograms, sortKey, sortDirection) : filteredPrograms;

  // Clearing a filter must not leave the reader on page 4 of an empty window.
  // Derived during render rather than in an effect, so typing in the search box
  // costs one render instead of two.
  const viewKey = `${searchQuery}:${filterStatus}:${sortKey}:${sortDirection}`;
  const [prevViewKey, setPrevViewKey] = useState(viewKey);
  if (viewKey !== prevViewKey) {
    setPrevViewKey(viewKey);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasFilters = searchQuery.trim() !== "" || filterStatus !== "";

  function clearFilters() {
    setSearchQuery("");
    setFilterStatus("");
  }

  const columns: Column<ProgramAdmin>[] = [
    {
      key: "title",
      label: "Title",
      sortable: true,
      render: (_value, row) => (
        <div className="min-w-0">
          <p className="break-words font-medium text-stone-900">{row.title}</p>
          <p className="truncate font-mono text-xs text-stone-500">{row.slug}</p>
        </div>
      ),
    },
    {
      key: "description",
      label: "Description",
      sortable: true,
      render: (value) => (
        <p className="max-w-xs truncate text-sm text-stone-600">{String(value ?? "")}</p>
      ),
    },
    {
      key: "isPublished",
      label: "Status",
      align: "center",
      sortable: true,
      render: (value) => (
        <Badge tone={value ? "success" : "neutral"} dot>
          {value ? "Published" : "Draft"}
        </Badge>
      ),
    },
    {
      key: "createdAt",
      label: "Created",
      sortable: true,
      align: "right",
      render: (value) => (
        <p className="whitespace-nowrap text-sm tabular-nums text-stone-600">
          {new Date(String(value)).toLocaleDateString()}
        </p>
      ),
    },
  ];

  async function handleDelete(program: ProgramAdmin) {
    try {
      setActionLoading(true);
      await deleteProgram(program.id);
      setDeleteDialog({ open: false, program: null });
      await loadPrograms();
      showToast(`“${program.title}” has been deleted.`, "success");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Couldn't delete this program. Please try again.",
        "error",
      );
      setDeleteDialog({ open: false, program: null });
    } finally {
      setActionLoading(false);
    }
  }

  async function handlePublish(program: ProgramAdmin, publish: boolean) {
    try {
      setActionLoading(true);
      await publishProgram(program.id, publish);
      setPublishDialog({ open: false, program: null, publish: true });
      await loadPrograms();
      showToast(publish ? `“${program.title}” is live.` : `“${program.title}” is back in draft.`, "success");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : `Couldn't ${publish ? "publish" : "unpublish"} this program.`,
        "error",
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCreate(data: ProgramWriteInput) {
    try {
      await createProgram(data);
      setCreateFormOpen(false);
      await loadPrograms();
      showToast("Program created.", "success");
    } catch (err) {
      throw err instanceof ApiError ? err : new Error("Failed to create program");
    }
  }

  async function handleUpdate(data: ProgramWriteInput) {
    if (!editingProgram) return;
    try {
      await updateProgram(editingProgram.id, data);
      setEditFormOpen(false);
      setEditingProgram(null);
      await loadPrograms();
      showToast("Program updated.", "success");
    } catch (err) {
      throw err instanceof ApiError ? err : new Error("Failed to update program");
    }
  }

  function handleView(program: ProgramAdmin) {
    // The public program page is the only place this content renders as a
    // reader sees it, so "view" means leaving the admin shell.
    router.push(`/programs/${program.slug}`);
  }

  function handleEdit(program: ProgramAdmin) {
    setEditingProgram(program);
    setEditFormOpen(true);
  }

  // Only a failed *list* load may replace the table; an action failure belongs
  // in a toast, otherwise one bad delete would blank the whole screen.
  if (error && !loading) {
    return <ErrorState title="Couldn't load programs" description={error} onRetry={() => void loadPrograms()} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <ListHeader description="Programs are the flagship initiatives shown on the public site. Unpublished programs stay in draft and are invisible to visitors.">
        <Button onClick={() => setCreateFormOpen(true)}>
          <Plus aria-hidden="true" className="size-4" />
          Add program
        </Button>
      </ListHeader>

      <SearchFilterBar
        searchLabel="Search programs"
        searchPlaceholder="Search by title or description..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        filters={[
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
        ]}
        onClearFilters={clearFilters}
      />

      <DataTable
        columns={columns}
        data={visible}
        loading={loading}
        caption="Programs"
        minWidth={760}
        onSort={(key, direction) => {
          setSortKey(key);
          setSortDirection(direction);
        }}
        sortKey={sortKey ?? undefined}
        sortDirection={sortDirection}
        empty={!loading && rows.length === 0}
        emptyTitle={hasFilters ? "No programs match these filters" : "No programs yet"}
        emptyDescription={
          hasFilters
            ? "Try a different search term or clear the status filter."
            : "Create a program and it will appear here, ready to publish."
        }
        emptyAction={
          hasFilters ? (
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button size="sm" onClick={() => setCreateFormOpen(true)}>
              <Plus aria-hidden="true" className="size-4" />
              Add program
            </Button>
          )
        }
        rangeLabel={
          rows.length > 0
            ? `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, rows.length)} of ${rows.length.toLocaleString()}`
            : undefined
        }
        rowActions={(program) => (
          <>
            <RowAction icon={Eye} label={`View ${program.title} on the site`} onClick={() => handleView(program)} />
            <RowAction icon={Edit} label={`Edit ${program.title}`} onClick={() => handleEdit(program)} />
            <RowAction
              icon={program.isPublished ? PowerOff : Power}
              label={program.isPublished ? `Unpublish ${program.title}` : `Publish ${program.title}`}
              onClick={() => setPublishDialog({ open: true, program, publish: !program.isPublished })}
            />
            <RowAction
              icon={Trash2}
              variant="danger"
              label={`Delete ${program.title}`}
              onClick={() => setDeleteDialog({ open: true, program })}
            />
          </>
        )}
      />

      <ClientPagination
        currentPage={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
        totalItems={rows.length}
        pageSize={PAGE_SIZE}
      />

      <Modal open={createFormOpen} onClose={() => setCreateFormOpen(false)} title="Add Program">
        <ProgramForm onSubmit={handleCreate} onCancel={() => setCreateFormOpen(false)} submitLabel="Add Program" />
      </Modal>

      <Modal
        open={editFormOpen}
        onClose={() => setEditFormOpen(false)}
        title="Edit Program"
        key={editingProgram?.id}
      >
        {editingProgram && (
          <ProgramForm
            program={editingProgram}
            onSubmit={handleUpdate}
            onCancel={() => {
              setEditFormOpen(false);
              setEditingProgram(null);
            }}
            submitLabel="Save changes"
          />
        )}
      </Modal>

      <ConfirmDialog
        open={deleteDialog.open}
        onClose={() => setDeleteDialog({ open: false, program: null })}
        onConfirm={() => deleteDialog.program && handleDelete(deleteDialog.program)}
        title="Delete this program?"
        message={
          deleteDialog.program
            ? `“${deleteDialog.program.title}” will be removed, along with anything linked to it. This can’t be undone.`
            : "This program will be removed. This can’t be undone."
        }
        confirmLabel="Delete program"
        variant="danger"
        loading={actionLoading}
      />

      <ConfirmDialog
        open={publishDialog.open}
        onClose={() => setPublishDialog({ open: false, program: null, publish: true })}
        onConfirm={() => publishDialog.program && handlePublish(publishDialog.program, publishDialog.publish)}
        title={publishDialog.publish ? "Publish this program?" : "Unpublish this program?"}
        message={
          publishDialog.program
            ? publishDialog.publish
              ? `“${publishDialog.program.title}” becomes visible on the public site as soon as it is published.`
              : `“${publishDialog.program.title}” disappears from the public site and returns to draft.`
            : publishDialog.publish
              ? "This program becomes visible on the public site as soon as it is published."
              : "This program disappears from the public site and returns to draft."
        }
        confirmLabel={publishDialog.publish ? "Publish" : "Unpublish"}
        loading={actionLoading}
      />
    </div>
  );
}
