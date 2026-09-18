import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const VideoIdInput = z.object({ youtubeId: z.string().min(5).max(20) });

export interface VideoMeta {
  title: string | null;
  channel: string | null;
}

/** Title + channel via YouTube oEmbed. No API key required. */
export const fetchVideoMeta = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => VideoIdInput.parse(input))
  .handler(async ({ data }): Promise<VideoMeta> => {
    try {
      const res = await fetch(
        `https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${data.youtubeId}`,
      );
      if (!res.ok) return { title: null, channel: null };
      const json = (await res.json()) as { title?: string; author_name?: string };
      return { title: json.title ?? null, channel: json.author_name ?? null };
    } catch {
      return { title: null, channel: null };
    }
  });

const PlaylistInput = z.object({ playlistId: z.string().min(2).max(64) });

export interface PlaylistItem {
  youtubeId: string;
  title: string;
  durationSeconds: number;
  channel: string | null;
}

export interface PlaylistResult {
  title: string | null;
  items: PlaylistItem[];
}

/** Reads a public playlist's videos straight from the playlist page — no API key needed. */
export const fetchPlaylistVideos = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => PlaylistInput.parse(input))
  .handler(async ({ data }): Promise<PlaylistResult> => {
    const res = await fetch(`https://www.youtube.com/playlist?list=${data.playlistId}&hl=en`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (!res.ok) {
      throw new Error("Couldn't reach that playlist. Make sure it's public and try again.");
    }
    const html = await res.text();

    const titleMatch = html.match(/<meta name="title" content="([^"]*)"/);
    const chunks = [
      ...html.split('"lockupViewModel":{').slice(1),
      ...html.split('"playlistVideoRenderer":{').slice(1),
    ];
    const items: PlaylistItem[] = [];
    const seen = new Set<string>();

    for (const chunk of chunks) {
      const segment = chunk.slice(0, 20000);
      const id =
        segment.match(/"contentId":"([\w-]{11})"/)?.[1] ??
        segment.match(/"videoId":"([\w-]{11})"/)?.[1];
      if (!id || seen.has(id)) continue;
      const title =
        segment.match(/"lockupMetadataViewModel":\{"title":\{"content":"((?:[^"\\]|\\.)*)"/)?.[1] ??
        segment.match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1] ??
        segment.match(/"title":\{"simpleText":"((?:[^"\\]|\\.)*)"/)?.[1];
      const seconds =
        Number(segment.match(/"lengthSeconds":"(\d+)"/)?.[1] ?? 0) ||
        clockToSeconds(segment.match(/"thumbnailBadgeViewModel":\{"text":"([\d:]+)"/)?.[1]);
      const channel =
        segment.match(/"metadataParts":\[\{"text":\{"content":"((?:[^"\\]|\\.)*)"/)?.[1] ??
        segment.match(/"shortBylineText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1];
      seen.add(id);
      items.push({
        youtubeId: id,
        title: decodeJsonText(title ?? "Untitled lecture"),
        durationSeconds: seconds > 0 ? seconds : 600,
        channel: channel ? decodeJsonText(channel) : null,
      });
    }

    if (items.length === 0) {
      throw new Error(
        "No videos found in that playlist. Private or unlisted playlists can't be read — add videos individually.",
      );
    }

    return { title: titleMatch?.[1] ? decodeEntities(titleMatch[1]) : null, items };
  });

function clockToSeconds(raw: string | undefined): number {
  if (!raw) return 0;
  return raw
    .split(":")
    .map((p) => Number(p) || 0)
    .reduce((acc, part) => acc * 60 + part, 0);
}

function decodeJsonText(raw: string): string {
  try {
    return JSON.parse(`"${raw}"`) as string;
  } catch {
    return raw;
  }
}

export interface TranscriptResult {
  content: string;
  language: string | null;
  /** Friendly reason when no transcript could be extracted (never throws). */
  error?: string;
}

interface CaptionTrack {
  baseUrl?: string;
  languageCode?: string;
  kind?: string;
}

const PLAYER_CLIENTS: { context: Record<string, unknown>; userAgent: string }[] = [
  {
    context: { clientName: "IOS", clientVersion: "20.10.38", hl: "en", gl: "US" },
    userAgent: "com.google.ios.youtube/20.10.38 (iPhone16,2; U; CPU iOS 18_0 like Mac OS X)",
  },
  {
    context: {
      clientName: "ANDROID",
      clientVersion: "20.10.38",
      androidSdkVersion: 30,
      hl: "en",
      gl: "US",
    },
    userAgent: "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip",
  },
  {
    context: {
      clientName: "ANDROID_VR",
      clientVersion: "1.60.19",
      deviceMake: "Oculus",
      deviceModel: "Quest 3",
      androidSdkVersion: 32,
      osName: "Android",
      osVersion: "12",
      hl: "en",
      gl: "US",
    },
    userAgent:
      "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12; GB) gzip",
  },
  {
    context: { clientName: "WEB", clientVersion: "2.20240726.00.00", hl: "en", gl: "US" },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  },
];

const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function captionTracksFromWatchPage(html: string): CaptionTrack[] {
  const marker = '"captionTracks":';
  const markerIndex = html.indexOf(marker);
  if (markerIndex < 0) return [];
  const start = html.indexOf("[", markerIndex + marker.length);
  if (start < 0) return [];

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < html.length; index += 1) {
    const char = html[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "[") depth += 1;
    else if (char === "]") {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, index + 1)) as CaptionTrack[];
        } catch {
          return [];
        }
      }
    }
  }
  return [];
}

async function loadCaptionTracksFromWatchPage(youtubeId: string): Promise<CaptionTrack[]> {
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${youtubeId}&hl=en`, {
      headers: { "User-Agent": BROWSER_USER_AGENT, "Accept-Language": "en-US,en;q=0.9" },
    });
    return res.ok ? captionTracksFromWatchPage(await res.text()) : [];
  } catch {
    return [];
  }
}

async function loadCaptionTracks(youtubeId: string): Promise<CaptionTrack[]> {
  for (const client of PLAYER_CLIENTS) {
    try {
      const res = await fetch(
        "https://www.youtube.com/youtubei/v1/player?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": client.userAgent,
            "Accept-Language": "en-US,en;q=0.9",
          },
          body: JSON.stringify({ context: { client: client.context }, videoId: youtubeId }),
        },
      );
      if (!res.ok) continue;
      const player = (await res.json()) as {
        captions?: {
          playerCaptionsTracklistRenderer?: { captionTracks?: CaptionTrack[] };
        };
      };
      const tracks = player.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
      if (tracks.length > 0) return tracks;
    } catch {
      // try the next client
    }
  }
  return loadCaptionTracksFromWatchPage(youtubeId);
}

/**
 * Pulls the published caption track for a video. Returns a friendly `error`
 * string instead of throwing — manual paste always works.
 */
export const fetchTranscript = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => VideoIdInput.parse(input))
  .handler(async ({ data }): Promise<TranscriptResult> => {
    const fail = (error: string): TranscriptResult => ({ content: "", language: null, error });

    const tracks = await loadCaptionTracks(data.youtubeId);
    if (tracks.length === 0) {
      return fail(
        "YouTube didn't return captions for this video (it may have none, or YouTube blocked the request). Paste or upload a transcript instead.",
      );
    }

    const track =
      tracks.find((t) => t.languageCode === "en" && t.kind !== "asr") ??
      tracks.find((t) => t.languageCode?.startsWith("en")) ??
      tracks[0];
    if (!track?.baseUrl) {
      return fail("No usable caption track found. Paste or upload a transcript instead.");
    }

    let content = "";
    try {
      const captionUrl = new URL(track.baseUrl);
      captionUrl.searchParams.set("fmt", "json3");
      const captionRes = await fetch(captionUrl, {
        headers: { "User-Agent": BROWSER_USER_AGENT, "Accept-Language": "en-US,en;q=0.9" },
      });
      if (!captionRes.ok) {
        return fail("The caption download failed. Paste or upload a transcript instead.");
      }
      const raw = await captionRes.text();
      if (raw.trim().startsWith("{")) {
        const json = JSON.parse(raw) as { events?: Array<{ segs?: Array<{ utf8?: string }> }> };
        content = (json.events ?? [])
          .flatMap((event) => event.segs ?? [])
          .map((segment) => segment.utf8 ?? "")
          .join(" ");
      } else {
        const matches = [
          ...raw.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g),
          ...raw.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g),
        ];
        content = matches.map((match) => decodeEntities(match[1] ?? "")).join(" ");
      }
      content = content.replace(/\s+/g, " ").trim();
    } catch {
      return fail("Could not download this video's captions. Paste the transcript instead.");
    }
    if (!content) {
      return fail("The caption track was empty. Paste or upload a transcript instead.");
    }

    return { content, language: track.languageCode ?? null };
  });

function decodeEntities(input: string): string {
  return input
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&amp;quot;|&quot;/g, '"')
    .replace(/&amp;#39;|&#39;/g, "'")
    .replace(/&amp;lt;|&lt;/g, "<")
    .replace(/&amp;gt;|&gt;/g, ">")
    .replace(/&amp;nbsp;|&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}
