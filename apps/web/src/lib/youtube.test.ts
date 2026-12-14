import { describe, expect, it } from "vitest";
import { getYouTubeVideo, isYouTubeVideoUrl } from "./youtube";

describe("getYouTubeVideo", () => {
  it("parses watch, short, Shorts, live and embed links into the same video", () => {
    const expected = {
      id: "abcDEF12345",
      watchUrl: "https://www.youtube.com/watch?v=abcDEF12345",
      thumbnailUrl: "https://i.ytimg.com/vi/abcDEF12345/hqdefault.jpg",
    };
    for (const url of [
      "https://www.youtube.com/watch?v=abcDEF12345",
      "https://youtube.com/watch?v=abcDEF12345&t=42s",
      "https://m.youtube.com/watch?feature=share&v=abcDEF12345",
      "https://youtu.be/abcDEF12345?si=example",
      "https://www.youtube.com/shorts/abcDEF12345?feature=share",
      "https://www.youtube.com/live/abcDEF12345",
      "https://www.youtube-nocookie.com/embed/abcDEF12345",
    ]) {
      expect(getYouTubeVideo(url)).toEqual(expected);
    }
  });

  it("returns null for channel, playlist, malformed and non-YouTube URLs", () => {
    for (const url of [
      null,
      "",
      "not a url",
      "https://www.youtube.com/@thecorporatemuslimah",
      "https://www.youtube.com/playlist?list=PL123",
      "https://www.youtube.com/watch?v=too-short",
      "javascript:alert(1)",
      "https://example.com/watch?v=abcDEF12345",
      "https://notyoutube.com/watch?v=abcDEF12345",
    ]) {
      expect(getYouTubeVideo(url)).toBeNull();
      if (url) expect(isYouTubeVideoUrl(url)).toBe(false);
    }
  });
});
