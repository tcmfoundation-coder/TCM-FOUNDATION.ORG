const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export interface YouTubeVideo {
  id: string;
  watchUrl: string;
  thumbnailUrl: string;
}

// Parses a YouTube video link into the ID/preview URLs the TCM TV card needs.
// Channel, playlist and embed-less links return null so the card falls back to
// its normal call to action rather than rendering an empty preview.
export function getYouTubeVideo(url: string | null | undefined): YouTubeVideo | null {
  if (!url) return null;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;

  const host = parsed.hostname.toLowerCase().replace(/^(?:www|m)\./, "");
  const segments = parsed.pathname.split("/").filter(Boolean);
  let id: string | null = null;

  if (host === "youtu.be") {
    id = segments[0] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parsed.pathname === "/watch") {
      id = parsed.searchParams.get("v");
    } else if (segments[0] === "embed" || segments[0] === "shorts" || segments[0] === "live" || segments[0] === "v") {
      id = segments[1] ?? null;
    }
  }

  if (!id || !VIDEO_ID.test(id)) return null;

  return {
    id,
    watchUrl: `https://www.youtube.com/watch?v=${id}`,
    thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  };
}

export function isYouTubeVideoUrl(url: string): boolean {
  return getYouTubeVideo(url) !== null;
}
