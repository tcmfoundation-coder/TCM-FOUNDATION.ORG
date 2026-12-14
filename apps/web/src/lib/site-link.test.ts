import { describe, expect, it } from "vitest";
import { isOnSitePath } from "./site-link";

// The same rule decides whether a configured link keeps the visitor on the
// site, so a protocol-relative value must not read as on-site.
describe("isOnSitePath", () => {
  it("accepts root-relative routes, with query or fragment", () => {
    expect(isOnSitePath("/resources")).toBe(true);
    expect(isOnSitePath("/resources/downloads")).toBe(true);
    expect(isOnSitePath("/get-involved#donate")).toBe(true);
    expect(isOnSitePath("/search?q=hijab")).toBe(true);
  });

  it("rejects absolute, protocol-relative and scheme-less values", () => {
    expect(isOnSitePath("https://youtube.com/@thecorporatemuslimah")).toBe(false);
    expect(isOnSitePath("http://localhost:3000/resources")).toBe(false);
    expect(isOnSitePath("//evil.example/resources")).toBe(false);
    expect(isOnSitePath("resources")).toBe(false);
    expect(isOnSitePath("")).toBe(false);
  });
});
