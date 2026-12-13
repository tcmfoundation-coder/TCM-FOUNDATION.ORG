"use client";

import { useState, useEffect } from "react";
import { ContentList } from "./content-list";
import { SupportServiceForm } from "./support-service-form";
import { Badge } from "../ui/badge";
import {
  listSupportServices,
  createSupportService,
  updateSupportService,
  deleteSupportService,
  type SupportService,
} from "@/lib/api/support";

export function SupportServicesList() {
  const [services, setServices] = useState<SupportService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingService, setEditingService] = useState<SupportService | null>(null);

  useEffect(() => {
    loadServices();
  }, []);

  async function loadServices() {
    try {
      setLoading(true);
      setError(null);
      const items = await listSupportServices();
      setServices(items);
    } catch (err) {
      setError("Failed to load support services");
      console.error("Support services load error:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(data: Partial<SupportService>) {
    await createSupportService(data);
    await loadServices();
  }

  async function handleUpdate(data: Partial<SupportService>) {
    if (!editingService) return;
    await updateSupportService(editingService.id, data);
    setEditingService(null);
    await loadServices();
  }

  async function handleDelete(service: SupportService) {
    await deleteSupportService(service.id);
  }

  function handleEdit(service: SupportService) {
    setEditingService(service);
  }

  return (
    <ContentList
      title="Support Services"
      description="The services visitors can choose from when they submit a Support Lab request."
      items={services}
      loading={loading}
      error={error}
      onLoad={loadServices}
      onEdit={handleEdit}
      onDelete={handleDelete}
      createForm={(close) => (
        <SupportServiceForm
          onSubmit={async (data) => {
            await handleCreate(data);
            close();
          }}
          onCancel={close}
        />
      )}
      editForm={
        editingService ? (
          <SupportServiceForm
            service={editingService}
            onSubmit={handleUpdate}
            onCancel={() => setEditingService(null)}
            submitLabel="Save changes"
          />
        ) : null
      }
      emptyTitle="No services yet"
      emptyDescription="The Support Lab form lists these, so an empty list leaves visitors with nothing to request."
      columns={[
        {
          key: "name",
          label: "Name",
          sortable: true,
          render: (value, row) => (
            <div>
              <p className="font-medium text-stone-900">{row.name}</p>
              {row.description && <p className="text-xs text-stone-500">{row.description}</p>}
            </div>
          ),
        },
        {
          key: "isActive",
          label: "Status",
          render: (value) => (
            <Badge tone={value ? "brand" : "neutral"}>{value ? "Active" : "Inactive"}</Badge>
          ),
        },
        {
          key: "order",
          label: "Order",
          render: (value) => <p className="text-sm text-stone-600">{String(value)}</p>,
        },
      ]}
    />
  );
}
