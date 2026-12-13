import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { TcmHubPopup } from "@/components/tcm-hub-popup";
import { AnchorScroll } from "@/components/ui/anchor-scroll";
import { BackToTop } from "@/components/ui/back-to-top";

// Public pages render CMS content fetched from the API at request time.
// Forcing dynamic rendering (rather than the default static/ISR prerender)
// means `next build` never needs a live API to succeed, and every visit
// gets the current published content instead of an up-to-60s-stale copy.
export const dynamic = "force-dynamic";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#main-content"
        data-no-smooth=""
        className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-4 focus-visible:z-[100] focus-visible:rounded-sm focus-visible:bg-white focus-visible:px-4 focus-visible:py-2.5 focus-visible:text-sm focus-visible:font-medium focus-visible:text-brand-700 focus-visible:shadow-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-700"
      >
        Skip to main content
      </a>
      <SiteHeader />
      {/* tabindex -1 is what makes the skip link land: without it the fragment
          scroll moves the viewport but `document.activeElement` stays on the link,
          so a screen-reader user is left reading the header they asked to leave. */}
      <div id="main-content" tabIndex={-1}>
        {children}
      </div>
      <SiteFooter />
      {/* Long-form public pages run past a viewport before the footer; this only
          appears once they have. */}
      <BackToTop />
      <AnchorScroll />
      {/* Renders nothing unless an enabled campaign is configured in
          Admin → Settings → Advanced Configuration. */}
      <TcmHubPopup />
    </>
  );
}
