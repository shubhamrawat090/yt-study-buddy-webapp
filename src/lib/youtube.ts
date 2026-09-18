export interface ParsedYoutubeLink {
  videoId: string | null;
  playlistId: string | null;
  valid: boolean;
}

export function parseYoutubeLink(raw: string): ParsedYoutubeLink {
  const input = raw.trim();
  if (!input) return { videoId: null, playlistId: null, valid: false };

  let url: URL | null = null;
  try {
    url = new URL(input.startsWith("http") ? input : `https://${input}`);
  } catch {
    url = null;
  }

  if (!url) {
    // Bare id fallback
    if (/^[\w-]{11}$/.test(input)) {
      return { videoId: input, playlistId: null, valid: true };
    }
    return { videoId: null, playlistId: null, valid: false };
  }

  const host = url.hostname.replace(/^www\./, "");
  const isYoutube =
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtu.be";
  if (!isYoutube) return { videoId: null, playlistId: null, valid: false };

  let videoId: string | null = null;
  if (host === "youtu.be") {
    videoId = url.pathname.slice(1).split("/")[0] || null;
  } else if (url.pathname === "/watch") {
    videoId = url.searchParams.get("v");
  } else if (url.pathname.startsWith("/embed/") || url.pathname.startsWith("/v/")) {
    videoId = url.pathname.split("/")[2] ?? null;
  } else if (url.pathname.startsWith("/shorts/")) {
    videoId = url.pathname.split("/")[2] ?? null;
  }

  if (videoId && !/^[\w-]{11}$/.test(videoId)) videoId = null;
  const playlistId = url.searchParams.get("list");

  return { videoId, playlistId, valid: Boolean(videoId || playlistId) };
}

export function thumbnailUrl(youtubeId: string | null, quality: "hq" | "mq" = "hq") {
  if (!youtubeId) return null;
  const file = quality === "hq" ? "hqdefault.jpg" : "mqdefault.jpg";
  return `https://i.ytimg.com/vi/${youtubeId}/${file}`;
}

export function watchUrl(youtubeId: string | null, playlistId?: string | null) {
  if (!youtubeId) return "https://www.youtube.com";
  const list = playlistId ? `&list=${playlistId}` : "";
  return `https://www.youtube.com/watch?v=${youtubeId}${list}`;
}

export function embedUrl(youtubeId: string | null) {
  if (!youtubeId) return null;
  return `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`;
}

export function openExternalUrl(url: string): void {
  if (typeof window === "undefined") return;
  if (window.self !== window.top) {
    void navigator.clipboard?.writeText(url).catch(() => undefined);
    import("sonner").then(({ toast }) =>
      toast.info("The preview blocks external tabs. Link copied — paste it in a new browser tab to open YouTube.", {
        duration: 6000,
      }),
    );
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
