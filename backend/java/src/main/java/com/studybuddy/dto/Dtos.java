package com.studybuddy.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Mirrors /shared/types.ts — keep the two in sync. */
public final class Dtos {
  private Dtos() {}

  public record HealthResponse(boolean ok, String backend, String version, String storage) {}

  public record GenerateNotesRequest(
      @NotBlank @Size(min = 40, message = "The transcript is too short to summarise.")
          String transcript,
      @NotBlank String format,
      @NotBlank String videoTitle,
      String prompt,
      String geminiKey) {}

  public record GenerateNotesResponse(String content, String provider) {}

  public record NoteJobView(
      String id,
      String status,
      String error,
      String resultContent,
      String resultProvider,
      String updatedAt) {}

  public record NoteJobCreated(String id, String status) {}

  public record VideoMeta(String title, String channel) {}

  public record PlaylistItem(String youtubeId, String title, int durationSeconds, String channel) {}

  public record PlaylistResponse(String title, List<PlaylistItem> items) {}

  public record TranscriptResponse(
      String status,
      String content,
      String language,
      String provider,
      String errorCode,
      String message,
      Integer httpStatus,
      String error) {}

  public record SaveStateResponse(boolean ok, String savedAt) {}

  public record ErrorResponse(String error) {}
}
