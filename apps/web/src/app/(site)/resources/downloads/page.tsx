import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Download as DownloadIcon } from "lucide-react";
import { listDownloads, type Download } from "@/lib/api/downloads";
import { formatBytes } from "@/lib/api/media-ref";
import { EmptyState } from "@/components/ui/empty-state";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Downloadable Materials",
  description: "Budget templates, CV templates, tax calculators, and other resources from TCM Foundation.",
  path: "/resources/downloads",
});

function fileTypeLabel(file: Download["file"]): string | null {
  if (!file) return null;
  if (file.filename?.includes(".")) {
    const ext = file.filename.split(".").pop()?.toUpperCase();
    if (ext && ext.length <= 5) return ext;
  }
  const subtype = file.mimeType?.split("/").pop()?.split(";")[0];
  return subtype ? subtype.toUpperCase() : null;
}

export default async function DownloadsIndexPage() {
  const downloads = await listDownloads();

  return (
    <main className="mx-auto max-w-6xl px-6 py-16 md:py-24">
      <Breadcrumbs items={[{ label: "Resources", href: "/resources" }, { label: "Downloadable Materials" }]} />
      <h1 className="mt-6 mb-12 font-display text-4xl font-medium tracking-tight text-stone-900 md:text-5xl">
        Downloadable Materials
      </h1>

      {downloads.length === 0 ? (
        <EmptyState icon={DownloadIcon} title="Downloadable materials coming soon" />
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          {downloads.map((download, index) => {
            const typeLabel = fileTypeLabel(download.file);
            const sizeLabel = download.file?.sizeBytes != null ? formatBytes(download.file.sizeBytes) : null;
            return (
              <Link
                key={download.id}
                href={`/resources/downloads/${download.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-sm border border-stone-200 bg-white transition-[border-color,box-shadow] duration-(--motion-base) ease-soft hover:border-brand-300 hover:shadow-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950">
                  {download.bannerImage ? (
                    <Image
                      src={download.bannerImage.secureUrl}
                      alt={download.bannerImage.altText}
                      fill
                      sizes="(min-width: 768px) 33vw, 100vw"
                      priority={index === 0}
                      loading={index > 0 && index < 3 ? "eager" : undefined}
                      className="object-cover transition-transform duration-(--motion-base) ease-soft group-hover:scale-105"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center"
                    >
                      <DownloadIcon className="size-10 text-white/25" />
                    </div>
                  )}
                  {typeLabel && (
                    <span className="absolute left-3 top-3 rounded-sm bg-stone-950/70 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-white backdrop-blur-sm">
                      {typeLabel}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col gap-2 p-5 sm:p-6">
                  <h2 className="font-display text-lg font-medium text-stone-900 md:text-xl">{download.title}</h2>
                  {download.description && (
                    <p className="line-clamp-3 text-sm leading-relaxed text-stone-600">{download.description}</p>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 transition-colors group-hover:text-brand-800">
                      View &amp; Download
                      <ArrowRight
                        aria-hidden="true"
                        className="size-4 transition-transform duration-(--motion-base) ease-soft group-hover:translate-x-0.5"
                      />
                    </span>
                    {sizeLabel && <span className="text-xs tabular-nums text-stone-500">{sizeLabel}</span>}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
