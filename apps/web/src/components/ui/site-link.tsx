"use client";

import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { isOnSitePath } from "@/lib/site-link";
import { ExternalLink } from "./external-link";

interface SiteLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: ReactNode;
  showIcon?: boolean;
}

// One entry point for the configured External Links fields, which may name a
// route on this site. Routing an on-site path through ExternalLink would open
// a second copy of the site in a new tab and announce it as leaving, so the
// branch has to happen here rather than at each call site.
export function SiteLink({ href, children, showIcon = true, ...props }: SiteLinkProps) {
  if (isOnSitePath(href)) {
    return (
      <Link {...props} href={href} className={`inline-flex items-center gap-1.5 ${props.className ?? ""}`}>
        {children}
      </Link>
    );
  }

  return (
    <ExternalLink href={href} showIcon={showIcon} {...props}>
      {children}
    </ExternalLink>
  );
}
