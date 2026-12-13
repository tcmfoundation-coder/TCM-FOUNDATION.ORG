import { SitePageSkeleton } from "@/components/ui/page-skeleton";

// Boundary for the whole public site: covers the home page and any page below
// that has no closer loading.tsx of its own.
export default function SiteLoading() {
  return <SitePageSkeleton />;
}
