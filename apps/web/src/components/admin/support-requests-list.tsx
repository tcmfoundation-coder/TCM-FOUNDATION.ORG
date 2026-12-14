"use client";

import { useEffect, useMemo, useState } from "react";
import { DataTable, Column } from "./data-table";
import { SearchFilterBar } from "./search-filter-bar";
import { Button } from "../ui/button";
import { Modal } from "../ui/modal";
import { SupportRequestDetail } from "./support-request-detail";
import { ErrorState } from "../ui/error-state";
import { ListHeader } from "./list-header";
import { RowActionsMenu } from "./row-actions-menu";
import { StatusBadge } from "./status";
import { ClientPagination } from "./client-pagination";
import { showToast } from "../ui/toast";
import { ApiError } from "@/lib/api-client";
import {
  listSupportRequests,
  updateSupportRequestStatus,
  assignSupportRequestHandler,
  type SupportRequest,
  type SupportRequestStatus,
} from "@/lib/api/support";

const PAGE_SIZE = 20;

// Column keys are not always field names — "service" lives on a relation — so
// sorting reads through an explicit accessor instead of `row[key]`.
const SORT_VALUES: Record<string, (r: SupportRequest) => string> = {
  requesterName: (r) => r.requesterName.toLowerCase(),
  service: (r) => r.service.name.toLowerCase(),
  status: (r) => r.status,
  createdAt: (r) => String(r.createdAt),
};

export function SupportRequestsList() {
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<SupportRequest | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string>();
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    loadRequests();
    // Runs once: `loadRequests` closes over nothing reactive, and re-adding it
    // would refetch on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadRequests() {
    try {
      setLoading(true);
      setError(null);
      const response = await listSupportRequests({ take: 100, status: filterStatus as SupportRequestStatus || undefined });
      setRequests(response.items);
    } catch (err) {
      setError("Failed to load support requests");
      console.error("Support requests load error:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateStatus(id: string, status: SupportRequestStatus) {
    try {
      setActionLoading(true);
      await updateSupportRequestStatus(id, status);
      showToast("Status updated.", "success");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Couldn't update the status. Please try again.", "error");
      // A 404 here means the request was deleted elsewhere since this list
      // last loaded — reload so the now-stale row doesn't linger.
      if (err instanceof ApiError && err.status === 404) setDetailModalOpen(false);
    } finally {
      setActionLoading(false);
      await loadRequests();
    }
  }

  async function handleAssignHandler(id: string, handledById: string | null) {
    try {
      setActionLoading(true);
      await assignSupportRequestHandler(id, handledById);
      showToast(handledById ? "Handler assigned." : "Handler removed.", "success");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Couldn't update the assignment. Please try again.", "error");
      if (err instanceof ApiError && err.status === 404) setDetailModalOpen(false);
    } finally {
      setActionLoading(false);
      await loadRequests();
    }
  }

  function handleView(request: SupportRequest) {
    setSelectedRequest(request);
    setDetailModalOpen(true);
  }

  const filteredRequests = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    const rows = requests.filter((request) => {
      const matchesSearch =
        !needle ||
        request.requesterName.toLowerCase().includes(needle) ||
        request.requesterEmail.toLowerCase().includes(needle) ||
        request.message.toLowerCase().includes(needle);
      const matchesStatus = !filterStatus || request.status === filterStatus;
      return matchesSearch && matchesStatus;
    });
    if (!sortKey) return rows;
    const value = SORT_VALUES[sortKey];
    if (!value) return rows;
    return [...rows].sort((a, b) => {
      const x = value(a);
      const y = value(b);
      return (x < y ? -1 : x > y ? 1 : 0) * (sortDirection === "asc" ? 1 : -1);
    });
  }, [requests, searchQuery, filterStatus, sortKey, sortDirection]);

  // Clearing a filter must not leave the reader on page 4 of an empty window.
  // Derived during render rather than in an effect: a setState inside an effect
  // renders this screen twice for every keystroke in the search box.
  const [prevViewKey, setPrevViewKey] = useState(`${searchQuery}:${filterStatus}:${sortKey}:${sortDirection}`);
  const viewKey = `${searchQuery}:${filterStatus}:${sortKey}:${sortDirection}`;
  if (viewKey !== prevViewKey) {
    setPrevViewKey(viewKey);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filteredRequests.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const searching = searchQuery.trim().length > 0 || filterStatus !== "";

  function clearFilters() {
    setSearchQuery("");
    setFilterStatus("");
  }

  const columns: Column<SupportRequest>[] = [
    {
      key: "requesterName",
      label: "Requester",
      sortable: true,
      render: (value, row) => (
        <div>
          <p className="font-medium text-stone-900">{row.requesterName}</p>
          <p className="text-xs text-stone-500">{row.requesterEmail}</p>
        </div>
      ),
    },
    {
      key: "service",
      label: "Service",
      sortable: true,
      render: (value, row) => <p className="text-sm text-stone-600">{row.service.name}</p>,
    },
    {
      key: "status",
      label: "Status",
      align: "center",
      sortable: true,
      render: (value) => <StatusBadge status={String(value)} />,
    },
    {
      key: "createdAt",
      label: "Created",
      sortable: true,
      align: "right",
      render: (value) => (
        <p className="text-sm text-stone-600 tabular-nums">{new Date(String(value)).toLocaleDateString()}</p>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <ListHeader description="View and manage TCM Support Lab requests. Each request is submitted anonymously through the public support form." />

      {error ? (
        <div role="alert">
          <ErrorState title="Couldn't load support requests" description={error} onRetry={loadRequests} />
        </div>
      ) : (
        <>
          <SearchFilterBar
            searchLabel="Search support requests"
            searchPlaceholder="Search by name, email, or message…"
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            filters={[
              {
                key: "status",
                label: "Status",
                options: [
                  { value: "NEW", label: "New" },
                  { value: "IN_PROGRESS", label: "In progress" },
                  { value: "RESOLVED", label: "Resolved" },
                  { value: "CLOSED", label: "Closed" },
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
            empty={!loading && filteredRequests.length === 0}
            caption="Support requests"
            sortKey={sortKey}
            sortDirection={sortDirection}
            onSort={(key, direction) => {
              setSortKey(key);
              setSortDirection(direction);
            }}
            emptyTitle={searching ? "No requests match your filters" : "No support requests yet"}
            emptyDescription={
              searching
                ? "Try a different name, email or keyword, or clear the status filter."
                : "Requests will appear here when someone submits the support form."
            }
            emptyAction={
              searching ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
            rangeLabel={
              filteredRequests.length > 0
                ? `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, filteredRequests.length)} of ${filteredRequests.length.toLocaleString()}`
                : undefined
            }
            rowActions={(item) => (
              <RowActionsMenu
                label={`Actions for request from ${item.requesterName}`}
                items={[{ label: "View", onSelect: () => handleView(item) }]}
              />
            )}
          />

          <ClientPagination
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={filteredRequests.length}
            pageSize={PAGE_SIZE}
          />
        </>
      )}

      <Modal
        open={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title="Support request details"
        size="lg"
      >
        {selectedRequest && (
          <SupportRequestDetail
            // Remount per request: the detail pane holds an unsaved status
            // draft, which would otherwise carry over to the next row opened.
            key={selectedRequest.id}
            request={selectedRequest}
            onUpdateStatus={handleUpdateStatus}
            onAssignHandler={handleAssignHandler}
            onClose={() => setDetailModalOpen(false)}
            loading={actionLoading}
          />
        )}
      </Modal>
    </div>
  );
}
