import type { Metadata } from "next";
import Link from "next/link";
import { Search as SearchIcon } from "lucide-react";
import { search } from "@/lib/api/search";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Search",
  description: "Search TCM Foundation's programs, resources, and opportunities.",
  path: "/search",
});

const TYPE_PATHS: Record<string, string> = {
  program: "/programs",
  blog: "/resources/blog",
  article: "/resources/articles",
  spotlight: "/resources/spotlights",
  opportunity: "/resources/opportunities",
  "call-for-application": "/call-for-applications",
};

const TYPE_LABELS: Record<string, string> = {
  program: "Program",
  blog: "Blog",
  article: "Article",
  spotlight: "Spotlight",
  opportunity: "Opportunity",
  "call-for-application": "Call for Applications",
};

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  const results = query ? await search(query) : [];

  return (
    <main className="mx-auto max-w-3xl px-6 py-16 md:py-24">
      <h1 className="font-display text-4xl font-medium tracking-tight text-stone-900 md:text-5xl">Search</h1>

      <form method="GET" className="mt-8 flex gap-2">
        <label htmlFor="search-input" className="sr-only">
          Search
        </label>
        <div className="relative flex-1">
          <SearchIcon aria-hidden="true" className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
          <input
            id="search-input"
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search programs, resources, and opportunities"
            className="w-full rounded-sm border border-stone-300 py-2.5 pl-10 pr-4 text-sm max-md:min-h-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-700"
          />
        </div>
        {/* buttonStyles rather than the hand-rolled classes it duplicated: the
            shared primitive is what carries the focus ring and the 44px touch
            target on phones (button.tsx), so this control now behaves like
            every other button on the site. */}
        <button type="submit" className={buttonStyles({ variant: "primary" })}>
          Search
        </button>
      </form>

      <div className="mt-10">
        {!query ? null : results.length === 0 ? (
          <EmptyState icon={SearchIcon} title={`No results for "${query}"`} description="Try a different search term." />
        ) : (
          <>
            {/* Search results are only announced here; without it a screen
                reader landing on this page from the header icon gets no cue
                that a search ran or what it returned. */}
            <p role="status" className="mb-4 text-sm text-stone-600">
              {results.length} {results.length === 1 ? "result" : "results"} for &ldquo;{query}&rdquo;
            </p>
            <ul className="flex flex-col divide-y divide-stone-200 border-y border-stone-200">
              {results.map((result) => (
                <li key={`${result.type}-${result.slug}`} className="py-4">
                  <Link
                    href={`${TYPE_PATHS[result.type]}/${result.slug}`}
                    className="group flex flex-col gap-1 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                  >
                    <span className="text-xs font-medium uppercase tracking-wide text-brand-700">
                      {TYPE_LABELS[result.type]}
                    </span>
                    <span className="font-medium text-stone-900 group-hover:text-brand-700">{result.title}</span>
                    {result.excerpt && <span className="line-clamp-1 text-sm text-stone-600">{result.excerpt}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
