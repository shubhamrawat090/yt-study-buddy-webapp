/** Provider-independent transcript contract shared by every backend. */
export type TranscriptStatus =
  | "success"
  | "no_accessible_transcript"
  | "provider_temporarily_failed"
  | "youtube_blocked"
  | "invalid_video_id";

export type TranscriptErrorCode =
  | "NO_ACCESSIBLE_TRANSCRIPT"
  | "PROVIDER_TEMPORARILY_FAILED"
  | "YOUTUBE_BLOCKED"
  | "INVALID_VIDEO_ID";

export interface Transcript {
  status: TranscriptStatus;
  content: string;
  language: string | null;
  provider: string;
  errorCode?: TranscriptErrorCode;
  message?: string;
  /** Upstream HTTP status when one response determined the outcome. */
  httpStatus?: number;
  /**
   * Short, safe, non-sensitive diagnostic identifier (e.g. "DNS_FAILURE",
   * "YOUTUBE_HTTP_429"). Contains no URLs, keys, or server internals, so it is
   * safe to surface in the application response for debugging.
   */
  diagnostic?: string;
  /** Backward-compatible display field for older clients. */
  error?: string;
}

export interface TranscriptProvider {
  getTranscript(videoId: string): Promise<Transcript>;
}
