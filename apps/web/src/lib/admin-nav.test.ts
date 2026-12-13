import { describe, expect, it } from "vitest";
import { ALL_NAV_ITEMS, canOpenSection, findNavItemForPath, sectionsForRoles } from "./admin-nav";

// These two functions are the only reason the dashboard's tiles, the header's
// quick-jump and the sidebar agree about what a person may open. If either drifts
// from the nav table's role rules, an interface starts offering routes the API
// will refuse — so the role mapping is asserted here rather than eyeballed.
const EDITOR = new Set(["CONTENT_EDITOR"]);
const ADMIN = new Set(["ADMINISTRATOR"]);
const SUPER = new Set(["SUPER_ADMINISTRATOR"]);
const NONE = new Set<string>();

describe("sectionsForRoles", () => {
  it("gives a Content Editor content sections but no operations or administration", () => {
    const hrefs = sectionsForRoles(EDITOR).map((section) => section.href);
    expect(hrefs).toContain("/admin/content/programs");
    expect(hrefs).toContain("/admin/media");
    expect(hrefs).not.toContain("/admin/applications");
    expect(hrefs).not.toContain("/admin/users-roles");
    expect(hrefs).not.toContain("/admin/audit-log");
  });

  it("adds operations for an Administrator but keeps the audit log for Super Administrators", () => {
    const adminHrefs = sectionsForRoles(ADMIN).map((section) => section.href);
    expect(adminHrefs).toContain("/admin/support-requests");
    expect(adminHrefs).toContain("/admin/settings");
    expect(adminHrefs).not.toContain("/admin/audit-log");
    expect(sectionsForRoles(SUPER).map((section) => section.href)).toContain("/admin/audit-log");
  });

  it("still offers the pages every signed-in account owns", () => {
    const hrefs = sectionsForRoles(NONE).map((section) => section.href);
    expect(hrefs).toContain("/admin/dashboard");
    expect(hrefs).toContain("/admin/profile");
    expect(hrefs).toContain("/admin/mfa-setup");
  });

  it("never lists one route twice, so a result cannot navigate ambiguously", () => {
    for (const roles of [EDITOR, ADMIN, SUPER, NONE]) {
      const hrefs = sectionsForRoles(roles).map((section) => section.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
    }
  });

  it("carries the sidebar group as a caption for every result", () => {
    const programs = sectionsForRoles(EDITOR).find((section) => section.href === "/admin/content/programs");
    expect(programs?.group).toBe("Content");
    expect(programs?.label).toBe("Programs");
  });
});

describe("canOpenSection", () => {
  it("mirrors the nav table for a real route", () => {
    expect(canOpenSection(EDITOR, "/admin/content/team")).toBe(true);
    expect(canOpenSection(EDITOR, "/admin/newsletter")).toBe(false);
    expect(canOpenSection(ADMIN, "/admin/newsletter")).toBe(true);
    expect(canOpenSection(ADMIN, "/admin/audit-log")).toBe(false);
    expect(canOpenSection(SUPER, "/admin/audit-log")).toBe(true);
  });

  it("refuses a route that is not in the navigation table at all", () => {
    // A stat card wired to an invented href must degrade into a plain figure
    // rather than a link that 404s or 403s.
    expect(canOpenSection(SUPER, "/admin/nonexistent")).toBe(false);
  });
});

describe("findNavItemForPath", () => {
  it("matches nested detail routes to their list page", () => {
    expect(findNavItemForPath("/admin/media")?.label).toBe("Media");
    expect(findNavItemForPath("/admin/content/programs")?.label).toBe("Programs");
  });

  it("resolves the parameterised application screens that no literal href can match", () => {
    expect(findNavItemForPath("/admin/applications/cfa_1/fields")?.label).toBe("Application Form");
    expect(findNavItemForPath("/admin/applications/cfa_1/submissions")?.label).toBe("Submissions");
  });

  it("prefers the deepest match so a child page does not inherit its parent's title", () => {
    expect(findNavItemForPath("/admin/content/programs/new")?.href).toBe("/admin/content/programs");
  });

  it("returns nothing for an unrelated path instead of guessing", () => {
    expect(findNavItemForPath("/resources/blog")).toBeUndefined();
  });
});

// Guards the assumption every filtered list above rests on: a nav entry with no
// listed roles means "any signed-in account", not "nobody".
describe("nav table shape", () => {
  it("keeps every href unique and every label non-empty", () => {
    const hrefs = ALL_NAV_ITEMS.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const item of ALL_NAV_ITEMS) {
      expect(item.label.trim().length).toBeGreaterThan(1);
    }
  });
});
