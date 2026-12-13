import type { Metadata } from "next";
import Link from "next/link";
import { LinkPill, LinkPillRow } from "@/components/ui/link-pill";
import { GraduationCap } from "lucide-react";
import { listOpportunities, type OpportunityType } from "@/lib/api/opportunities";
import { EmptyState } from "@/components/ui/empty-state";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { ExternalLink } from "@/components/ui/external-link";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Opportunities Desk",
  description: "Curated grants, scholarships, fellowships, and competitions from TCM Foundation.",
  path: "/resources/opportunities",
});

const FILTERS: { label: string; value?: OpportunityType }[] = [
  { label: "All" },
  { label: "Career", value: "CAREER" },
  { label: "Business", value: "BUSINESS" },
  { label: "Education", value: "EDUCATION" },
];

export default async function OpportunitiesIndexPage({
  searchParams,
}: PageProps<"/resources/opportunities">) {
  const { type } = await searchParams;
  const selectedType = typeof type === "string" ? (type as OpportunityType) : undefined;
  const response = await listOpportunities({ type: selectedType });
  const opportunities = Array.isArray(response) ? response : response?.items || [];

  return (
    <main className="mx-auto max-w-6xl px-6 py-16 md:py-24">
      <Breadcrumbs items={[{ label: "Resources", href: "/resources" }, { label: "Opportunities Desk" }]} />
      <h1 className="mt-6 mb-6 font-display text-4xl font-medium tracking-tight text-stone-900 md:text-5xl">
        Opportunities Desk
      </h1>

      <LinkPillRow className="mb-10">
        {FILTERS.map((filter) => (
          <LinkPill
            key={filter.label}
            href={filter.value ? `/resources/opportunities?type=${filter.value}` : "/resources/opportunities"}
            active={selectedType === filter.value}
          >
            {filter.label}
          </LinkPill>
        ))}
      </LinkPillRow>

      {opportunities.length === 0 ? (
        <EmptyState icon={GraduationCap} title="No opportunities available right now" />
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          {opportunities.map((opportunity) => (
            <article key={opportunity.id} className="flex flex-col gap-3 rounded-sm border border-stone-200 p-6">
              <Badge tone="brand">{opportunity.type}</Badge>
              {/* The detail route exists (and is in the sitemap) but nothing in
                  the interface linked to it: the only action on a card sent
                  people straight off-site. The title is now the way in, while
                  "Apply" keeps its existing external destination. */}
              <h2 className="font-display text-lg font-medium text-stone-900">
                <Link
                  href={`/resources/opportunities/${opportunity.slug}`}
                  className="rounded-sm hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                >
                  {opportunity.title}
                </Link>
              </h2>
              <p className="line-clamp-3 text-sm text-stone-600">{opportunity.description}</p>
              {opportunity.deadline && (
                <p className="text-xs text-stone-500">
                  Deadline: {new Date(opportunity.deadline).toLocaleDateString()}
                </p>
              )}
              <ExternalLink
                href={opportunity.externalApplyUrl}
                className="mt-2 w-fit text-sm font-medium text-brand-700 hover:text-brand-800"
              >
                Apply
              </ExternalLink>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
