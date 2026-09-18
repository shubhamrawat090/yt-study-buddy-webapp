import {
  YoutubeTranscript,
  YoutubeTranscriptDisabledError,
  YoutubeTranscriptError,
  YoutubeTranscriptNotAvailableError,
  YoutubeTranscriptNotAvailableLanguageError,
  YoutubeTranscriptTooManyRequestError,
  YoutubeTranscriptVideoUnavailableError,
} from "youtube-transcript";
import type { Transcript, TranscriptProvider } from "./transcript.js";

const VIDEO_ID = /^[\w-]{11}$/;

/**
 * Transcript provider backed by the `youtube-transcript` npm package.
 * Library errors are mapped onto the provider-independent status contract so
 * the UI can tell "no captions" apart from "YouTube blocked the request".
 *
 * DEBUGGING: before any classification happens, the COMPLETE original error
 * (name, message, stack, code, cause, HTTP status) is logged verbatim so the
 * deployed environment shows exactly what YouTube / the network returned.
 * No secrets (keys, cookies, auth headers) are ever logged.
 */
export class YoutubeTranscriptLibProvider implements TranscriptProvider {
  readonly name = "youtube-transcript";

  async getTranscript(videoId: string): Promise<Transcript> {
    const id = videoId?.trim() ?? "";
    if (!VIDEO_ID.test(id)) {
      return this.failure(
        "invalid_video_id",
        "INVALID_VIDEO_ID",
        "That doesn't look like a valid YouTube video link or ID.",
        undefined,
        "INVALID_VIDEO_ID",
      );
    }

    try {
      // >>> THE actual transcript request is executed here, on the server. <<<
      const segments = await YoutubeTranscript.fetchTranscript(id);
      const content = segments
        .map((s) => s.text)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      if (!content) {
        return this.failure(
          "no_accessible_transcript",
          "NO_ACCESSIBLE_TRANSCRIPT",
          "The caption track came back empty. Paste or upload a transcript instead.",
          undefined,
          "EMPTY_CAPTION_TRACK",
        );
      }

      return {
        status: "success",
        content,
        language: segments[0]?.lang ?? null,
        provider: this.name,
      };
    } catch (err) {
      return this.classify(err, id);
    }
  }

  /**
   * Logs the COMPLETE original error, then maps it onto the status contract.
   * The error object reaches this method untouched — nothing is caught,
   * wrapped, or stringified before this point.
   */
  private classify(err: unknown, videoId: string): Transcript {
    const isError = err instanceof Error;
    const record = err as {
      code?: unknown;
      cause?: unknown;
      status?: unknown;
      statusCode?: unknown;
      constructor?: { name?: string };
    };
    const message = isError ? err.message : String(err);
    const httpStatus =
      typeof record.status === "number"
        ? record.status
        : typeof record.statusCode === "number"
          ? record.statusCode
          : undefined;

    // Structured, secret-free dump of the ORIGINAL error, before any mapping.
    console.error(
      "[transcript-provider] FULL ERROR",
      JSON.stringify({
        provider: this.name,
        videoId,
        errorName: isError ? err.name : typeof err,
        errorKind: record.constructor?.name ?? null,
        message,
        stack: isError ? err.stack : undefined,
        code: record.code ?? null,
        cause:
          record.cause instanceof Error
            ? `${record.cause.name}: ${record.cause.message}`
            : (record.cause ?? null),
        httpStatus: httpStatus ?? null,
        // The library concludes "disabled" from the page it received; if the
        // video actually has captions, that page was usually a bot-check.
        note:
          err instanceof YoutubeTranscriptDisabledError
            ? "library reported 'disabled' — if this video truly has captions, YouTube likely served a bot-check page that the library read as 'transcript disabled'"
            : undefined,
      }),
    );

    const diagnostic = this.diagnose(err, message, record.code, httpStatus);

    if (err instanceof YoutubeTranscriptTooManyRequestError) {
      return this.failure(
        "youtube_blocked",
        "YOUTUBE_BLOCKED",
        "YouTube blocked this automated request (too many requests from this server). Paste or upload the transcript instead.",
        429,
        diagnostic,
      );
    }
    if (
      err instanceof YoutubeTranscriptDisabledError ||
      err instanceof YoutubeTranscriptNotAvailableError ||
      err instanceof YoutubeTranscriptNotAvailableLanguageError
    ) {
      return this.failure(
        "no_accessible_transcript",
        "NO_ACCESSIBLE_TRANSCRIPT",
        "This video has no accessible captions. Paste or upload a transcript instead.",
        undefined,
        diagnostic,
      );
    }
    if (err instanceof YoutubeTranscriptVideoUnavailableError) {
      return this.failure(
        "invalid_video_id",
        "INVALID_VIDEO_ID",
        "That video is unavailable on YouTube.",
        undefined,
        diagnostic,
      );
    }
    if (/not a bot|LOGIN_REQUIRED|unusual traffic|captcha/i.test(message)) {
      return this.failure(
        "youtube_blocked",
        "YOUTUBE_BLOCKED",
        "YouTube blocked or rejected the transcript request from this server. Paste or upload the transcript instead.",
        httpStatus,
        diagnostic,
      );
    }
    return this.failure(
      "provider_temporarily_failed",
      "PROVIDER_TEMPORARILY_FAILED",
      "The transcript service failed temporarily. Try again, or paste the transcript instead.",
      httpStatus,
      diagnostic,
    );
  }

  /**
   * Fine-grained, secret-free diagnostic identifier. Distinguishes:
   * invalid ID, video unavailable, no captions (per library error type),
   * HTTP 403 / 429, bot rejection, DNS failure, connection failure, timeout,
   * library parsing/compat failure, and unexpected errors.
   */
  private diagnose(
    err: unknown,
    message: string,
    code: unknown,
    httpStatus?: number,
  ): string {
    if (err instanceof YoutubeTranscriptTooManyRequestError) return "YOUTUBE_HTTP_429";
    if (httpStatus === 429) return "YOUTUBE_HTTP_429";
    if (httpStatus === 403) return "YOUTUBE_HTTP_403";
    if (err instanceof YoutubeTranscriptDisabledError) return "NO_CAPTIONS_PER_LIBRARY_DISABLED";
    if (err instanceof YoutubeTranscriptNotAvailableLanguageError) return "NO_CAPTIONS_LANGUAGE";
    if (err instanceof YoutubeTranscriptNotAvailableError) return "NO_CAPTIONS_NOT_AVAILABLE";
    if (err instanceof YoutubeTranscriptVideoUnavailableError) return "VIDEO_UNAVAILABLE";
    if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "DNS_FAILURE";
    if (code === "ECONNREFUSED" || code === "ECONNRESET" || code === "EPIPE")
      return "CONNECTION_FAILURE";
    if (
      code === "ETIMEDOUT" ||
      code === "ABORT_ERR" ||
      (err instanceof Error && err.name === "AbortError")
    )
      return "TIMEOUT";
    if (/not a bot|LOGIN_REQUIRED|unusual traffic|captcha/i.test(message))
      return "YOUTUBE_BOT_REJECTION";
    // Base-class YoutubeTranscriptError (not one of the typed subclasses)
    // means the library threw something its own error types don't cover —
    // typically a parsing or compatibility failure.
    if (err instanceof YoutubeTranscriptError) return "LIBRARY_ERROR";
    if (err instanceof Error) return "UNEXPECTED_ERROR";
    return "UNEXPECTED_NON_ERROR_THROWN";
  }

  private failure(
    status: Transcript["status"],
    errorCode: NonNullable<Transcript["errorCode"]>,
    message: string,
    httpStatus?: number,
    diagnostic?: string,
  ): Transcript {
    const isDev =
      typeof process !== "undefined" && process.env?.["NODE_ENV"] !== "production";
    // Dev-only: surface the diagnostic identifier in the message the app shows.
    const userMessage = isDev && diagnostic ? `${message} [diagnostic: ${diagnostic}]` : message;
    return {
      status,
      content: "",
      language: null,
      provider: this.name,
      errorCode,
      message: userMessage,
      ...(httpStatus ? { httpStatus } : {}),
      ...(diagnostic ? { diagnostic } : {}),
      error: userMessage,
    };
  }
}
