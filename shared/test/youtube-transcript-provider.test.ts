import { describe, expect, it } from "vitest";
import { YouTubeTranscriptProvider } from "../youtube-transcript-provider";

const player = (status: string, reason = "") =>
  new Response(JSON.stringify({ playabilityStatus: { status, reason } }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

describe("YouTubeTranscriptProvider", () => {
  it("rejects malformed video IDs", async () => {
    const provider = new YouTubeTranscriptProvider(async () => new Response());
    expect((await provider.getTranscript("bad")).status).toBe("invalid_video_id");
  });

  it("preserves bot blocking returned with HTTP 200", async () => {
    const provider = new YouTubeTranscriptProvider(async (input) =>
      String(input).includes("youtubei")
        ? player("LOGIN_REQUIRED", "Sign in to confirm you’re not a bot")
        : new Response("automated requests", { status: 200 }),
    );
    const result = await provider.getTranscript("LD-UfSo-7Hw");
    expect(result.status).toBe("youtube_blocked");
    expect(result.errorCode).toBe("YOUTUBE_BLOCKED");
    expect(result.httpStatus).toBe(200);
  });

  it("distinguishes an accessible video with no caption tracks", async () => {
    const provider = new YouTubeTranscriptProvider(async (input) =>
      String(input).includes("youtubei")
        ? player("OK")
        : new Response("<html></html>", { status: 200 }),
    );
    expect((await provider.getTranscript("abcdefghijk")).status).toBe("no_accessible_transcript");
  });

  it("distinguishes provider network failure", async () => {
    const provider = new YouTubeTranscriptProvider(async () => {
      throw new TypeError("network down");
    });
    expect((await provider.getTranscript("abcdefghijk")).status).toBe("provider_temporarily_failed");
  });
});
