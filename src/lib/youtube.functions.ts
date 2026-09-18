import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { YoutubeTranscriptLibProvider } from "../../shared/youtube-transcript-lib-provider";
import type { Transcript } from "../../shared/transcript";

const VideoIdInput = z.object({ youtubeId: z.string().max(200) });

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

const transcriptProvider = new YoutubeTranscriptLibProvider();

/** Fetches captions server-side through the provider-independent transcript layer. */
export const fetchTranscript = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => VideoIdInput.parse(input))
  .handler(async ({ data }): Promise<Transcript> =>
    transcriptProvider.getTranscript(data.youtubeId),
  );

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
