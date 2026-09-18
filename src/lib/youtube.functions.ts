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
}

/**
 * Pulls the published caption track for a video. Falls back with a clear error
 * when the uploader has not published captions — manual paste always works.
 */
export const fetchTranscript = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => VideoIdInput.parse(input))
  .handler(async ({ data }): Promise<TranscriptResult> => {
    // YouTube no longer ships caption metadata in the watch page HTML, so ask
    // the player endpoint (Android client) for the caption track list.
    const playerRes = await fetch(
      "https://www.youtube.com/youtubei/v1/player?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip",
          "Accept-Language": "en-US,en;q=0.9",
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: "ANDROID",
              clientVersion: "20.10.38",
              androidSdkVersion: 30,
              hl: "en",
              gl: "US",
            },
          },
          videoId: data.youtubeId,
        }),
      },
    );
    if (!playerRes.ok) {
      throw new Error("Could not reach YouTube for this video. Paste the transcript instead.");
    }

    const player = (await playerRes.json()) as {
      captions?: {
        playerCaptionsTracklistRenderer?: {
          captionTracks?: { baseUrl?: string; languageCode?: string; kind?: string }[];
        };
      };
    };
    const tracks = player.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
    if (tracks.length === 0) {
      throw new Error(
        "This video has no published captions, so a transcript can't be extracted. Paste or upload one instead.",
      );
    }

    const track =
      tracks.find((t) => t.languageCode === "en" && t.kind !== "asr") ??
      tracks.find((t) => t.languageCode?.startsWith("en")) ??
      tracks[0];
    if (!track?.baseUrl) {
      throw new Error("No usable caption track found. Paste or upload a transcript instead.");
    }

    const xmlRes = await fetch(track.baseUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (!xmlRes.ok) {
      throw new Error("The caption download failed. Paste or upload a transcript instead.");
    }
    const xml = await xmlRes.text();

    // Old format uses <text>, the current srv3 format uses <p>/<s> segments.
    const matches = [
      ...xml.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g),
      ...xml.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g),
    ];
    const parts = matches.map((m) => decodeEntities(m[1] ?? ""));
    const content = parts.join(" ").replace(/\s+/g, " ").trim();
    if (!content) {
      throw new Error("The caption track was empty. Paste or upload a transcript instead.");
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
