"use client";

import { Badge } from "../ui/badge";
import type { Column } from "./data-table";

/**
 * The shape shared by every editorial collection — articles, blog posts and
 * spotlights — which is why all three had grown the same "no columns declared,
 * so dump the raw fields" table. One definition keeps their lists comparable.
 */
interface EditorialRow {
  slug: string;
  title: string;
  isPublished: boolean;
  publishedAt: string | null;
  updatedAt: string;
  author?: { id: string; email: string } | null;
  categories?: { id: string; name: string }[];
}

interface EditorialColumnOptions<T> {
  /** Secondary line under the title, for collections whose subject isn't a category. */
  subtitle?: (row: T) => string | null;
  /** Pass false for collections with no author relation, so the column isn't all dashes. */
  author?: boolean;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function editorialColumns<T extends EditorialRow>(options: EditorialColumnOptions<T> = {}): Column<T>[] {
  const { subtitle, author = true } = options;

  const columns: Column<T>[] = [
    {
      key: "title",
      label: "Title",
      sortable: true,
      render: (_value, row) => {
        const sub = subtitle?.(row) ?? (row.categories?.length ? row.categories.map((c) => c.name).join(", ") : null);
        return (
          <div>
            <p className="font-medium text-stone-900">{row.title}</p>
            {sub && <p className="text-xs text-stone-500">{sub}</p>}
            <p className="break-all text-xs text-stone-400">{row.slug}</p>
          </div>
        );
      },
    },
    {
      key: "isPublished",
      label: "Status",
      align: "center",
      sortable: true,
      render: (_value, row) =>
        row.isPublished ? (
          <Badge tone="success" dot>
            Published
          </Badge>
        ) : (
          <Badge tone="neutral" dot>
            Draft
          </Badge>
        ),
    },
  ];

  if (author) {
    columns.push({
      key: "author",
      label: "Author",
      render: (_value, row) => <p className="break-all text-sm text-stone-600">{row.author?.email ?? "—"}</p>,
    });
  }

  columns.push(
    {
      key: "publishedAt",
      label: "Published",
      align: "right",
      sortable: true,
      render: (_value, row) => (
        <p className="text-sm text-stone-600 tabular-nums">{formatDate(row.publishedAt)}</p>
      ),
    },
    {
      key: "updatedAt",
      label: "Updated",
      align: "right",
      sortable: true,
      render: (_value, row) => (
        <p className="text-sm text-stone-600 tabular-nums">{formatDate(row.updatedAt)}</p>
      ),
    },
  );

  return columns;
}
