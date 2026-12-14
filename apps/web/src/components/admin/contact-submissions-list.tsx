"use client";

import { useState, useEffect, useMemo } from "react";
import { DataTable, Column } from "./data-table";
import { SearchFilterBar } from "./search-filter-bar";
import { Button } from "../ui/button";
import { Modal } from "../ui/modal";
import { ContactSubmissionDetail } from "./contact-submission-detail";
import { ErrorState } from "../ui/error-state";
import { ListHeader } from "./list-header";
import { ClientPagination } from "./client-pagination";
import { RowActionsMenu } from "./row-actions-menu";
import { listContactSubmissions, type ContactSubmission } from "@/lib/api/contact";
import { sortRows } from "@/lib/table-sort";

const PAGE_SIZE = 20;

export function ContactSubmissionsList() {
  const [submissions, setSubmissions] = useState<ContactSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ContactSubmission | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  useEffect(() => {
    // Runs once: search and sorting happen client-side over these rows, so
    // re-running on state change would only refetch what is already loaded.
    loadSubmissions();
  }, []);

  async function loadSubmissions() {
    try {
      setLoading(true);
      setError(null);
      const response = await listContactSubmissions({ take: 100 });
      setSubmissions(response.items);
    } catch (err) {
      setError("Failed to load contact submissions");
      console.error("Contact submissions load error:", err);
    } finally {
      setLoading(false);
    }
  }

  function handleView(submission: ContactSubmission) {
    setSelected(submission);
    setDetailModalOpen(true);
  }

  const filteredSubmissions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return submissions;
    return submissions.filter(
      (submission) =>
        submission.name.toLowerCase().includes(query) ||
        submission.email.toLowerCase().includes(query) ||
        submission.subject.toLowerCase().includes(query) ||
        submission.message.toLowerCase().includes(query),
    );
  }, [submissions, searchQuery]);

  const rows = sortKey ? sortRows(filteredSubmissions, sortKey, sortDirection) : filteredSubmissions;

  // Reset the window, not the data: a search that empties page 3 should land on
  // page 1 of whatever remains, and deriving this during render costs a single
  // pass instead of the extra effect render.
  const viewKey = `${searchQuery}:${sortKey}:${sortDirection}`;
  const [prevViewKey, setPrevViewKey] = useState(viewKey);
  if (viewKey !== prevViewKey) {
    setPrevViewKey(viewKey);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const searching = searchQuery.trim().length > 0;

  const columns: Column<ContactSubmission>[] = [
    {
      key: "name",
      label: "From",
      sortable: true,
      render: (value, row) => (
        <div className="min-w-0">
          <p className="break-words font-medium text-stone-900">{row.name}</p>
          <p className="truncate text-xs text-stone-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: "subject",
      label: "Subject",
      sortable: true,
      render: (value, row) => (
        <p className="max-w-xs break-words text-sm text-stone-600">{row.subject}</p>
      ),
    },
    {
      key: "createdAt",
      label: "Received",
      sortable: true,
      align: "right",
      render: (value) => (
        <p className="whitespace-nowrap text-sm tabular-nums text-stone-600">
          {new Date(String(value)).toLocaleDateString()}
        </p>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <ListHeader description="General inquiries submitted through the public Contact form. Names, emails and messages here are personal data — read them only to answer the person." />

      {error ? (
        <div role="alert">
          <ErrorState title="Couldn't load contact submissions" description={error} onRetry={() => void loadSubmissions()} />
        </div>
      ) : (
        <>
          <SearchFilterBar
            searchLabel="Search contact submissions"
            searchPlaceholder="Search by name, email, subject, or message..."
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            filters={[]}
            onClearFilters={() => setSearchQuery("")}
          />

          <DataTable
            columns={columns}
            data={visible}
            loading={loading}
            caption="Contact submissions"
            minWidth={720}
            onSort={(key, direction) => {
              setSortKey(key);
              setSortDirection(direction);
            }}
            sortKey={sortKey ?? undefined}
            sortDirection={sortDirection}
            empty={!loading && rows.length === 0}
            emptyTitle={searching ? "No messages match your search" : "No contact submissions yet"}
            emptyDescription={
              searching
                ? "Try a different name, email address or subject line."
                : "Messages sent through the public Contact form will appear here."
            }
            emptyAction={
              searching ? (
                <Button variant="secondary" size="sm" onClick={() => setSearchQuery("")}>
                  Clear search
                </Button>
              ) : undefined
            }
            rangeLabel={
              rows.length > 0
                ? `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, rows.length)} of ${rows.length.toLocaleString()}`
                : undefined
            }
            rowActions={(item) => (
              <RowActionsMenu
                label={`Actions for message from ${item.name}`}
                items={[{ label: "View message", onSelect: () => handleView(item) }]}
              />
            )}
          />

          <ClientPagination
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={rows.length}
            pageSize={PAGE_SIZE}
          />
        </>
      )}

      <Modal
        open={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title="Contact submission"
        size="lg"
        key={selected?.id}
      >
        {selected && <ContactSubmissionDetail submission={selected} onClose={() => setDetailModalOpen(false)} />}
      </Modal>
    </div>
  );
}
