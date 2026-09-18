import {
  YoutubeTranscript,
  YoutubeTranscriptDisabledError,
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
      );
    }

    try {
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
        );
      }

      return {
        status: "success",
        content,
        language: segments[0]?.lang ?? null,
        provider: this.name,
      };
    } catch (err) {
      return this.classify(err);
    }
  }

  private classify(err: unknown): Transcript {
    const message = err instanceof Error ? err.message : String(err);
    console.info(
      "[transcript-provider]",
      JSON.stringify({ provider: this.name, error: message }),
    );

    if (err instanceof YoutubeTranscriptTooManyRequestError) {
      return this.failure(
        "youtube_blocked",
        "YOUTUBE_BLOCKED",
        "YouTube blocked this automated request (too many requests from this server). Paste or upload the transcript instead.",
        429,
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
      );
    }
    if (err instanceof YoutubeTranscriptVideoUnavailableError) {
      return this.failure(
        "invalid_video_id",
        "INVALID_VIDEO_ID",
        "That video is unavailable on YouTube.",
      );
    }
    if (/not a bot|LOGIN_REQUIRED|unusual traffic|captcha/i.test(message)) {
      return this.failure(
        "youtube_blocked",
        "YOUTUBE_BLOCKED",
        "YouTube blocked or rejected the transcript request from this server. Paste or upload the transcript instead.",
      );
    }
    return this.failure(
      "provider_temporarily_failed",
      "PROVIDER_TEMPORARILY_FAILED",
      "The transcript service failed temporarily. Try again, or paste the transcript instead.",
    );
  }

  private failure(
    status: Transcript["status"],
    errorCode: NonNullable<Transcript["errorCode"]>,
    message: string,
    httpStatus?: number,
  ): Transcript {
    return {
      status,
      content: "",
      language: null,
      provider: this.name,
      errorCode,
      message,
      ...(httpStatus ? { httpStatus } : {}),
      error: message,
    };
  }
}
