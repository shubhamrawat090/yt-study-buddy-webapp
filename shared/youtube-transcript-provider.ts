import type {
  Transcript,
  TranscriptErrorCode,
  TranscriptProvider,
  TranscriptStatus,
} from "./transcript.js";

interface CaptionTrack {
  baseUrl?: string;
  languageCode?: string;
  kind?: string;
}

interface AttemptState {
  blockedStatus?: number;
  networkFailed: boolean;
  providerFailed: boolean;
  definitiveNoCaptions: boolean;
  invalidVideo: boolean;
}

const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const PLAYER_URL =
  "https://www.youtube.com/youtubei/v1/player?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";

const PLAYER_CLIENTS: Array<{ name: string; context: Record<string, unknown>; userAgent: string }> = [
  {
    name: "IOS",
    context: { clientName: "IOS", clientVersion: "20.10.38", hl: "en", gl: "US" },
    userAgent: "com.google.ios.youtube/20.10.38 (iPhone16,2; U; CPU iOS 18_0 like Mac OS X)",
  },
  {
    name: "ANDROID",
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
    name: "ANDROID_VR",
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
    userAgent: "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12; GB) gzip",
  },
  {
    name: "WEB",
    context: { clientName: "WEB", clientVersion: "2.20240726.00.00", hl: "en", gl: "US" },
    userAgent: BROWSER_USER_AGENT,
  },
];

function failure(
  status: Exclude<TranscriptStatus, "success">,
  errorCode: TranscriptErrorCode,
  message: string,
  httpStatus?: number,
): Transcript {
  return {
    status,
    content: "",
    language: null,
    provider: "youtube-captions",
    errorCode,
    message,
    error: message,
    ...(httpStatus === undefined ? {} : { httpStatus }),
  };
}

function safeSnippet(value: string): string {
  return value.replace(/\s+/g, " ").slice(0, 400);
}

function logAttempt(details: Record<string, unknown>): void {
  console.info("[transcript-provider]", JSON.stringify(details));
}

function captionTracksFromWatchPage(html: string): CaptionTrack[] {
  const markerIndex = html.indexOf('"captionTracks":');
  const start = markerIndex < 0 ? -1 : html.indexOf("[", markerIndex);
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
    else if (char === "]" && --depth === 0) {
      try {
        return JSON.parse(html.slice(start, index + 1)) as CaptionTrack[];
      } catch {
        return [];
      }
    }
  }
  return [];
}

function decodeEntities(input: string): string {
  return input
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;quot;|&quot;/g, '"')
    .replace(/&amp;#39;|&#39;/g, "'")
    .replace(/&amp;lt;|&lt;/g, "<")
    .replace(/&amp;gt;|&gt;/g, ">")
    .replace(/&amp;nbsp;|&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function parseCaptionBody(raw: string): string {
  if (raw.trim().startsWith("{")) {
    const json = JSON.parse(raw) as { events?: Array<{ segs?: Array<{ utf8?: string }> }> };
    return (json.events ?? [])
      .flatMap((event) => event.segs ?? [])
      .map((segment) => segment.utf8 ?? "")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }
  const matches = [
    ...raw.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g),
    ...raw.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g),
  ];
  return matches
    .map((match) => decodeEntities(match[1] ?? ""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function isBlocked(status: number, body: string): boolean {
  return (
    status === 403 ||
    status === 429 ||
    /LOGIN_REQUIRED|confirm you(?:'|’)re not a bot|automated (?:queries|requests)|unusual traffic/i.test(body)
  );
}

export class YouTubeTranscriptProvider implements TranscriptProvider {
  constructor(private readonly fetcher: typeof fetch = fetch) {}

  async getTranscript(videoId: string): Promise<Transcript> {
    if (!/^[\w-]{11}$/.test(videoId)) {
      logAttempt({ stage: "validation", videoId, outcome: "invalid_video_id" });
      return failure(
        "invalid_video_id",
        "INVALID_VIDEO_ID",
        "Invalid YouTube URL or video ID. Check the link and try again.",
      );
    }

    const state: AttemptState = {
      networkFailed: false,
      providerFailed: false,
      definitiveNoCaptions: false,
      invalidVideo: false,
    };
    let tracks: CaptionTrack[] = [];

    for (const client of PLAYER_CLIENTS) {
      try {
        const response = await this.fetcher(PLAYER_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": client.userAgent,
            "Accept-Language": "en-US,en;q=0.9",
          },
          body: JSON.stringify({ context: { client: client.context }, videoId }),
        });
        const body = await response.text();
        let player: {
          playabilityStatus?: { status?: string; reason?: string };
          captions?: { playerCaptionsTracklistRenderer?: { captionTracks?: CaptionTrack[] } };
        } = {};
        try {
          player = JSON.parse(body) as typeof player;
        } catch {
          state.providerFailed = true;
        }
        const playability = player.playabilityStatus?.status ?? null;
        const reason = player.playabilityStatus?.reason ?? null;
        logAttempt({
          stage: "player",
          client: client.name,
          videoId,
          httpStatus: response.status,
          playability,
          reason,
          response: response.ok ? undefined : safeSnippet(body),
        });
        if (isBlocked(response.status, `${playability ?? ""} ${reason ?? ""} ${body}`)) {
          state.blockedStatus = response.status;
          continue;
        }
        if (!response.ok) {
          if (response.status === 404) state.invalidVideo = true;
          else state.providerFailed = true;
          continue;
        }
        if (playability === "ERROR" && /invalid|not found/i.test(reason ?? "")) {
          state.invalidVideo = true;
          continue;
        }
        const candidate = player.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
        if (candidate.length > 0) {
          tracks = candidate;
          break;
        }
        if (playability === "OK") state.definitiveNoCaptions = true;
      } catch (error) {
        state.networkFailed = true;
        logAttempt({
          stage: "player",
          client: client.name,
          videoId,
          networkError: error instanceof Error ? error.message : String(error),
        });
      }
    }

    if (tracks.length === 0) {
      try {
        const response = await this.fetcher(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
          headers: { "User-Agent": BROWSER_USER_AGENT, "Accept-Language": "en-US,en;q=0.9" },
        });
        const body = await response.text();
        tracks = response.ok ? captionTracksFromWatchPage(body) : [];
        const blocked = isBlocked(response.status, body);
        logAttempt({
          stage: "watch-page",
          videoId,
          httpStatus: response.status,
          blocked,
          captionTrackCount: tracks.length,
          response: response.ok && !blocked ? undefined : safeSnippet(body),
        });
        if (blocked) state.blockedStatus = response.status;
        else if (response.status === 404) state.invalidVideo = true;
        else if (!response.ok) state.providerFailed = true;
        else if (tracks.length === 0) state.definitiveNoCaptions = true;
      } catch (error) {
        state.networkFailed = true;
        logAttempt({
          stage: "watch-page",
          videoId,
          networkError: error instanceof Error ? error.message : String(error),
        });
      }
    }

    if (tracks.length === 0) {
      if (state.invalidVideo) {
        return failure("invalid_video_id", "INVALID_VIDEO_ID", "Invalid YouTube URL or video ID.", 404);
      }
      if (state.definitiveNoCaptions && state.blockedStatus === undefined) {
        return failure(
          "no_accessible_transcript",
          "NO_ACCESSIBLE_TRANSCRIPT",
          "This video has no accessible transcript. You can paste or upload one instead.",
        );
      }
      if (state.blockedStatus !== undefined) {
        return failure(
          "youtube_blocked",
          "YOUTUBE_BLOCKED",
          "YouTube blocked or rejected the transcript request. Try again later, or paste or upload the transcript.",
          state.blockedStatus,
        );
      }
      return failure(
        "provider_temporarily_failed",
        "PROVIDER_TEMPORARILY_FAILED",
        "The transcript provider temporarily failed. Try again later, or paste or upload the transcript.",
      );
    }

    const track =
      tracks.find((item) => item.languageCode === "en" && item.kind !== "asr") ??
      tracks.find((item) => item.languageCode?.startsWith("en")) ??
      tracks[0];
    if (!track?.baseUrl) {
      logAttempt({ stage: "track-selection", videoId, outcome: "missing_base_url" });
      return failure(
        "no_accessible_transcript",
        "NO_ACCESSIBLE_TRANSCRIPT",
        "This video has no accessible transcript. You can paste or upload one instead.",
      );
    }

    try {
      const captionUrl = new URL(track.baseUrl);
      captionUrl.searchParams.set("fmt", "json3");
      const response = await this.fetcher(captionUrl, {
        headers: { "User-Agent": BROWSER_USER_AGENT, "Accept-Language": "en-US,en;q=0.9" },
      });
      const raw = await response.text();
      logAttempt({
        stage: "caption-download",
        videoId,
        httpStatus: response.status,
        bytes: raw.length,
        contentType: response.headers.get("content-type"),
        response: response.ok ? undefined : safeSnippet(raw),
      });
      if (isBlocked(response.status, raw)) {
        return failure(
          "youtube_blocked",
          "YOUTUBE_BLOCKED",
          "YouTube blocked or rejected the transcript request. Try again later, or paste or upload the transcript.",
          response.status,
        );
      }
      if (!response.ok) {
        return failure(
          "provider_temporarily_failed",
          "PROVIDER_TEMPORARILY_FAILED",
          "The transcript provider temporarily failed. Try again later, or paste or upload the transcript.",
          response.status,
        );
      }
      const content = parseCaptionBody(raw);
      if (!content) {
        return failure(
          "no_accessible_transcript",
          "NO_ACCESSIBLE_TRANSCRIPT",
          "The available caption track was empty. You can paste or upload a transcript instead.",
        );
      }
      logAttempt({ stage: "complete", videoId, outcome: "success", language: track.languageCode ?? null });
      return {
        status: "success",
        content,
        language: track.languageCode ?? null,
        provider: "youtube-captions",
      };
    } catch (error) {
      logAttempt({
        stage: "caption-download",
        videoId,
        networkOrParseError: error instanceof Error ? error.message : String(error),
      });
      return failure(
        "provider_temporarily_failed",
        "PROVIDER_TEMPORARILY_FAILED",
        "The transcript provider temporarily failed. Try again later, or paste or upload the transcript.",
      );
    }
  }
}
