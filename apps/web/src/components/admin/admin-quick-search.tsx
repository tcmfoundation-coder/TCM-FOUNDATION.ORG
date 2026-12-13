"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Modal } from "../ui/modal";
import { sectionsForRoles } from "@/lib/admin-nav";
import { buttonStyles } from "../ui/button";
import type { MyRoles } from "@/lib/api/roles";

/**
 * The sketch's top-bar search box, built against what the application can
 * actually answer. There is no cross-entity admin search endpoint (the API's
 * `/search` covers published public content only) and no notification store, so
 * this searches the one index that is real, complete and instantly useful from
 * anywhere in the admin: the navigation itself. Every result is a route the
 * caller's roles may open, and every result navigates — nothing here is a
 * decorative input.
 */
export function AdminQuickSearch({ roles }: { roles: MyRoles["roles"] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const activeRoleNames = useMemo(
    () => new Set(roles.filter((r) => r.status === "ACTIVE").map((r) => r.role)),
    [roles],
  );
  const sections = useMemo(() => sectionsForRoles(activeRoleNames), [activeRoleNames]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return sections;
    return sections.filter(
      (section) =>
        section.label.toLowerCase().includes(needle) || section.group.toLowerCase().includes(needle),
    );
  }, [query, sections]);

  function openPalette() {
    setQuery("");
    setActive(0);
    setOpen(true);
  }

  function goTo(href: string) {
    setOpen(false);
    router.push(href);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.key === "k" && (event.metaKey || event.ctrlKey))) return;
      const target = event.target;
      // Never hijack ⌘K while someone is writing in a field — the admin area is
      // full of long-form editors, and a palette that steals their keystroke is
      // worse than no palette.
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      setQuery("");
      setActive(0);
      setOpen(true);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // The dialog restores focus to its close button when it opens; the input is
  // what someone reaching for ⌘K actually wants.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Keep the highlighted row on screen while arrowing through the list. Done in
  // an effect rather than a per-item ref callback so typing does not detach and
  // reattach every row's ref on each keystroke.
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active, results.length]);

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter") {
      const target = results[active];
      if (target) {
        event.preventDefault();
        goTo(target.href);
      }
    } else if (event.key === "Escape") {
      // Chromium spends the first Escape inside a `type="search"` field clearing
      // the text, so a palette with something typed in it takes two presses to
      // dismiss. Claiming the key here closes it on the first press, matching the
      // rest of the app's dialogs.
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        className={buttonStyles({
          variant: "ghost",
          className:
            "w-9 shrink-0 gap-2 rounded-sm border border-stone-200 bg-stone-50 text-sm font-normal max-md:size-11 max-md:px-0 md:w-64 md:px-3 lg:w-72",
        })}
        aria-haspopup="dialog"
        aria-label="Jump to a section"
      >
        <Search aria-hidden="true" className="size-4 shrink-0" />
        <span className="hidden truncate md:inline">Jump to a section</span>
        <kbd
          aria-hidden="true"
          className="ml-auto hidden shrink-0 rounded-sm border border-stone-200 bg-white px-1.5 py-0.5 font-mono text-xs text-stone-500 md:block"
        >
          Ctrl K
        </kbd>
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Jump to a section" size="md">
        <div className="flex flex-col gap-3">
          <label htmlFor="admin-quick-search" className="sr-only">
            Search admin sections
          </label>
          <input
            id="admin-quick-search"
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKeyDown}
            autoComplete="off"
            placeholder="Programs, media, users…"
            className="w-full rounded-sm border border-stone-300 px-3 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-brand-700"
          />

          <p aria-live="polite" className="text-xs text-stone-500">
            {results.length === 0
              ? `No section matches “${query.trim()}”.`
              : `${results.length} ${results.length === 1 ? "section" : "sections"} you can open.`}
          </p>

          {results.length > 0 && (
            <ul ref={listRef} className="-mx-1 flex max-h-[50vh] flex-col gap-0.5 overflow-y-auto">
              {results.map((section, index) => {
                const Icon = section.icon;
                return (
                  <li key={section.href}>
                    <button
                      type="button"
                      data-active={index === active}
                      onClick={() => goTo(section.href)}
                      className={`flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-700 ${
                        index === active ? "bg-brand-50 text-brand-900" : "text-stone-700 hover:bg-stone-50"
                      }`}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0 text-stone-500" />
                      <span className="min-w-0 flex-1 truncate font-medium">{section.label}</span>
                      <span className="shrink-0 text-xs text-stone-500">{section.group}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Modal>
    </>
  );
}
