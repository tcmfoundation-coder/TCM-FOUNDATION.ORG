import { describe, expect, it } from "vitest";
import {
  AVATAR_MAX_BYTES,
  MEDIA_SIZE_LIMITS,
  formatSizeLimit,
  categoryOf,
  validateAvatarFile,
  validateMediaFile,
} from "./media-limits";

/**
 * These checks are the difference between an instant message and a progress bar
 * that reaches 100% and then fails, so the important assertion is not that a
 * bad file is refused but that the refusal names the limit the server will
 * actually apply. They mirror apps/api/src/modules/media/media.constants.ts.
 */
function file(type: string, size: number, name = "example"): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe("categoryOf", () => {
  it("maps a declared MIME type onto the server's categories", () => {
    expect(categoryOf(file("image/webp", 10))).toBe("IMAGE");
    expect(categoryOf(file("application/pdf", 10))).toBe("DOCUMENT");
    expect(categoryOf(file("video/mp4", 10))).toBe("VIDEO");
  });

  it("returns null for anything the API would refuse outright", () => {
    expect(categoryOf(file("application/x-msdownload", 10))).toBeNull();
    expect(categoryOf(file("", 10))).toBeNull();
  });
});

describe("validateMediaFile", () => {
  it("accepts a file inside its category limit", () => {
    expect(validateMediaFile(file("image/jpeg", 800_000, "photo.jpg"))).toBeNull();
    expect(validateMediaFile(file("application/pdf", 9_000_000, "report.pdf"), ["DOCUMENT"])).toBeNull();
  });

  it("rejects a type the field does not take and lists what it does", () => {
    const problem = validateMediaFile(file("video/mp4", 1_000, "clip.mp4"), ["IMAGE"]);
    expect(problem).toMatch(/Unsupported file type/);
    expect(problem).toContain("JPEG, PNG, WebP, GIF or SVG image");
  });

  it("quotes the offending file and the limit for its own category", () => {
    const problem = validateMediaFile(file("image/png", MEDIA_SIZE_LIMITS.IMAGE + 1, "huge.png"))!;
    expect(problem).toContain("huge.png");
    expect(problem).toContain(formatSizeLimit(MEDIA_SIZE_LIMITS.IMAGE));
    expect(problem).not.toContain(formatSizeLimit(MEDIA_SIZE_LIMITS.DOCUMENT));
    // Observed in the browser as "the limit for a image" — the article has to
    // agree with the category the message names.
    expect(problem).toContain("for an image is");
  });

  it("refuses an empty file rather than storing a zero-byte record", () => {
    expect(validateMediaFile(file("image/jpeg", 0, "blank.jpg"))).toMatch(/empty/i);
  });
});

describe("validateAvatarFile", () => {
  it("uses the profile-picture ceiling, not the library's image ceiling", () => {
    const oversized = file("image/jpeg", AVATAR_MAX_BYTES + 1, "selfie.jpg");
    expect(validateMediaFile(oversized, ["IMAGE"])).toBeNull();
    expect(validateAvatarFile(oversized)).toContain(formatSizeLimit(AVATAR_MAX_BYTES));
  });

  it("refuses vector art, which the media library accepts", () => {
    const svg = file("image/svg+xml", 400, "logo.svg");
    expect(validateMediaFile(svg, ["IMAGE"])).toBeNull();
    expect(validateAvatarFile(svg)).toMatch(/SVG/i);
  });

  it("accepts the raster formats the API's declared-type gate allows", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "image/gif"]) {
      expect(validateAvatarFile(file(type, 5_000, "face"))).toBeNull();
    }
  });
});
