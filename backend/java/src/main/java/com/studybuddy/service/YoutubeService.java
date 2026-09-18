package com.studybuddy.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.studybuddy.dto.Dtos.PlaylistItem;
import com.studybuddy.dto.Dtos.PlaylistResponse;
import com.studybuddy.dto.Dtos.TranscriptResponse;
import com.studybuddy.dto.Dtos.VideoMeta;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

/** Mirrors src/lib/youtube.functions.ts — no YouTube API key required. */
@Service
public class YoutubeService implements TranscriptProvider {
  private static final String BROWSER_UA =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

  private final ObjectMapper mapper = new ObjectMapper();
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20)).build();

  public VideoMeta fetchVideoMeta(String youtubeId) {
    try {
      HttpRequest request =
          HttpRequest.newBuilder(
                  URI.create(
                      "https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v="
                          + youtubeId))
              .GET()
              .build();
      HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() >= 400) return new VideoMeta(null, null);
      JsonNode json = mapper.readTree(response.body());
      return new VideoMeta(
          json.path("title").asText(null), json.path("author_name").asText(null));
    } catch (Exception e) {
      return new VideoMeta(null, null);
    }
  }

  public PlaylistResponse fetchPlaylist(String playlistId) {
    String html;
    try {
      HttpRequest request =
          HttpRequest.newBuilder(
                  URI.create("https://www.youtube.com/playlist?list=" + playlistId + "&hl=en"))
              .header("User-Agent", BROWSER_UA)
              .header("Accept-Language", "en-US,en;q=0.9")
              .GET()
              .build();
      HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() >= 400) {
        throw new IllegalStateException(
            "Couldn't reach that playlist. Make sure it's public and try again.");
      }
      html = response.body();
    } catch (IllegalStateException e) {
      throw e;
    } catch (Exception e) {
      throw new IllegalStateException("Couldn't reach that playlist: " + e.getMessage(), e);
    }

    List<String> chunks = new ArrayList<>();
    chunks.addAll(split(html, "\"lockupViewModel\":{"));
    chunks.addAll(split(html, "\"playlistVideoRenderer\":{"));

    List<PlaylistItem> items = new ArrayList<>();
    Set<String> seen = new LinkedHashSet<>();
    for (String chunk : chunks) {
      String segment = chunk.length() > 20000 ? chunk.substring(0, 20000) : chunk;
      String id = first(segment, "\"contentId\":\"([\\w-]{11})\"");
      if (id == null) id = first(segment, "\"videoId\":\"([\\w-]{11})\"");
      if (id == null || !seen.add(id)) continue;

      String title =
          firstOf(
              segment,
              "\"lockupMetadataViewModel\":\\{\"title\":\\{\"content\":\"((?:[^\"\\\\]|\\\\.)*)\"",
              "\"title\":\\{\"runs\":\\[\\{\"text\":\"((?:[^\"\\\\]|\\\\.)*)\"",
              "\"title\":\\{\"simpleText\":\"((?:[^\"\\\\]|\\\\.)*)\"");
      String lengthSeconds = first(segment, "\"lengthSeconds\":\"(\\d+)\"");
      int seconds =
          lengthSeconds != null
              ? Integer.parseInt(lengthSeconds)
              : clockToSeconds(
                  first(segment, "\"thumbnailBadgeViewModel\":\\{\"text\":\"([\\d:]+)\""));
      String channel =
          firstOf(
              segment,
              "\"metadataParts\":\\[\\{\"text\":\\{\"content\":\"((?:[^\"\\\\]|\\\\.)*)\"",
              "\"shortBylineText\":\\{\"runs\":\\[\\{\"text\":\"((?:[^\"\\\\]|\\\\.)*)\"");

      items.add(
          new PlaylistItem(
              id,
              decodeJsonText(title == null ? "Untitled lecture" : title),
              seconds > 0 ? seconds : 600,
              channel == null ? null : decodeJsonText(channel)));
    }

    if (items.isEmpty()) {
      throw new IllegalStateException(
          "No videos found in that playlist. Private or unlisted playlists can't be read — add videos individually.");
    }
    String playlistTitle = first(html, "<meta name=\"title\" content=\"([^\"]*)\"");
    return new PlaylistResponse(
        playlistTitle == null ? null : decodeEntities(playlistTitle), items);
  }

  private static final List<Map<String, Object>> PLAYER_CLIENTS =
      List.of(
          Map.of(
              "userAgent",
              "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip",
              "context",
              Map.of(
                  "clientName", "ANDROID",
                  "clientVersion", "20.10.38",
                  "androidSdkVersion", 30,
                  "hl", "en",
                  "gl", "US")),
          Map.of(
              "userAgent",
              "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_0 like Mac OS X)",
              "context",
              Map.of("clientName", "IOS", "clientVersion", "20.10.4", "hl", "en", "gl", "US")),
          Map.of(
              "userAgent",
              BROWSER_UA,
              "context",
              Map.of(
                  "clientName", "WEB", "clientVersion", "2.20240726.00.00", "hl", "en", "gl",
                  "US")));

  private TranscriptResponse transcriptFailure(
      String status, String code, String message, Integer httpStatus) {
    return new TranscriptResponse(
        status, "", null, "youtube-captions", code, message, httpStatus, message);
  }

  @Override
  public TranscriptResponse getTranscript(String youtubeId) {
    return fetchTranscript(youtubeId);
  }

  /** Returns a structured outcome so callers can distinguish each failure class. */
  public TranscriptResponse fetchTranscript(String youtubeId) {
    if (youtubeId == null || !youtubeId.matches("[\\w-]{11}")) {
      return transcriptFailure(
          "invalid_video_id", "INVALID_VIDEO_ID",
          "Invalid YouTube URL or video ID. Check the link and try again.", null);
    }
    JsonNode tracks = null;
    boolean youtubeBlocked = false;
    boolean noCaptionsConfirmed = false;
    Integer upstreamStatus = null;
    for (Map<String, Object> client : PLAYER_CLIENTS) {
      try {
        String body =
            mapper.writeValueAsString(
                Map.of("context", Map.of("client", client.get("context")), "videoId", youtubeId));
        HttpRequest request =
            HttpRequest.newBuilder(
                    URI.create(
                        "https://www.youtube.com/youtubei/v1/player?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8"))
                .header("Content-Type", "application/json")
                .header("User-Agent", String.valueOf(client.get("userAgent")))
                .header("Accept-Language", "en-US,en;q=0.9")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        upstreamStatus = response.statusCode();
        String responseBody = response.body();
        JsonNode player = mapper.readTree(responseBody);
        String playability = player.path("playabilityStatus").path("status").asText("");
        String reason = player.path("playabilityStatus").path("reason").asText("");
        boolean blocked = response.statusCode() == 403 || response.statusCode() == 429
            || "LOGIN_REQUIRED".equals(playability)
            || reason.toLowerCase().contains("not a bot")
            || reason.toLowerCase().contains("automated request");
        System.out.printf(
            "[transcript-provider] stage=player videoId=%s httpStatus=%d playability=%s reason=%s%n",
            youtubeId, response.statusCode(), playability, reason);
        if (blocked) {
          youtubeBlocked = true;
          continue;
        }
        if (response.statusCode() >= 400) continue;
        JsonNode candidate =
            player
                .path("captions")
                .path("playerCaptionsTracklistRenderer")
                .path("captionTracks");
        if (candidate.isArray() && !candidate.isEmpty()) {
          tracks = candidate;
          break;
        }
        if ("OK".equals(playability)) noCaptionsConfirmed = true;
      } catch (Exception exception) {
        System.out.printf(
            "[transcript-provider] stage=player videoId=%s error=%s%n",
            youtubeId, exception.getMessage());
      }
    }

    if (tracks == null) {
      if (youtubeBlocked) {
        return transcriptFailure(
            "youtube_blocked", "YOUTUBE_BLOCKED",
            "YouTube blocked or rejected the transcript request. Try again later, or paste or upload the transcript.",
            upstreamStatus);
      }
      if (noCaptionsConfirmed) {
        return transcriptFailure(
            "no_accessible_transcript", "NO_ACCESSIBLE_TRANSCRIPT",
            "This video has no accessible transcript. You can paste or upload one instead.",
            upstreamStatus);
      }
      return transcriptFailure(
          "provider_temporarily_failed", "PROVIDER_TEMPORARILY_FAILED",
          "The transcript provider temporarily failed. Try again later, or paste or upload the transcript.",
          upstreamStatus);
    }

    JsonNode chosen = null;
    for (JsonNode track : tracks) {
      if ("en".equals(track.path("languageCode").asText())
          && !"asr".equals(track.path("kind").asText())) {
        chosen = track;
        break;
      }
    }
    if (chosen == null) {
      for (JsonNode track : tracks) {
        if (track.path("languageCode").asText("").startsWith("en")) {
          chosen = track;
          break;
        }
      }
    }
    if (chosen == null) chosen = tracks.get(0);

    String baseUrl = chosen.path("baseUrl").asText("");
    if (baseUrl.isBlank()) {
      return transcriptFailure(
          "no_accessible_transcript", "NO_ACCESSIBLE_TRANSCRIPT",
          "This video has no accessible transcript. You can paste or upload one instead.", null);
    }

    String xml;
    try {
      HttpRequest request =
          HttpRequest.newBuilder(URI.create(baseUrl))
              .header("User-Agent", BROWSER_UA)
              .header("Accept-Language", "en-US,en;q=0.9")
              .GET()
              .build();
      HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
      System.out.printf(
          "[transcript-provider] stage=caption-download videoId=%s httpStatus=%d bytes=%d%n",
          youtubeId, response.statusCode(), response.body().length());
      if (response.statusCode() >= 400) {
        return transcriptFailure(
            response.statusCode() == 403 || response.statusCode() == 429
                ? "youtube_blocked" : "provider_temporarily_failed",
            response.statusCode() == 403 || response.statusCode() == 429
                ? "YOUTUBE_BLOCKED" : "PROVIDER_TEMPORARILY_FAILED",
            response.statusCode() == 403 || response.statusCode() == 429
                ? "YouTube blocked or rejected the transcript request. Try again later, or paste or upload the transcript."
                : "The transcript provider temporarily failed. Try again later, or paste or upload the transcript.",
            response.statusCode());
      }
      xml = response.body();
    } catch (Exception e) {
      return transcriptFailure(
          "provider_temporarily_failed", "PROVIDER_TEMPORARILY_FAILED",
          "The transcript provider temporarily failed. Try again later, or paste or upload the transcript.", null);
    }

    StringBuilder out = new StringBuilder();
    appendMatches(out, xml, "<text[^>]*>([\\s\\S]*?)</text>");
    appendMatches(out, xml, "<p[^>]*>([\\s\\S]*?)</p>");
    String content = out.toString().replaceAll("\\s+", " ").trim();
    if (content.isEmpty()) {
      return transcriptFailure(
          "no_accessible_transcript", "NO_ACCESSIBLE_TRANSCRIPT",
          "The available caption track was empty. You can paste or upload a transcript instead.", null);
    }
    return new TranscriptResponse(
        "success", content, chosen.path("languageCode").asText(null),
        "youtube-captions", null, "Transcript successfully retrieved.", null, null);
  }

  private void appendMatches(StringBuilder out, String xml, String regex) {
    Matcher matcher = Pattern.compile(regex).matcher(xml);
    while (matcher.find()) {
      out.append(decodeEntities(matcher.group(1))).append(' ');
    }
  }

  static List<String> split(String haystack, String needle) {
    List<String> parts = new ArrayList<>();
    int index = haystack.indexOf(needle);
    while (index >= 0) {
      int next = haystack.indexOf(needle, index + needle.length());
      parts.add(haystack.substring(index + needle.length(), next < 0 ? haystack.length() : next));
      index = next;
    }
    return parts;
  }

  static String first(String input, String regex) {
    Matcher matcher = Pattern.compile(regex).matcher(input);
    return matcher.find() ? matcher.group(1) : null;
  }

  static String firstOf(String input, String... regexes) {
    for (String regex : regexes) {
      String found = first(input, regex);
      if (found != null) return found;
    }
    return null;
  }

  public static int clockToSeconds(String raw) {
    if (raw == null || raw.isBlank()) return 0;
    int total = 0;
    for (String part : raw.split(":")) {
      int value;
      try {
        value = Integer.parseInt(part.trim());
      } catch (NumberFormatException e) {
        value = 0;
      }
      total = total * 60 + value;
    }
    return total;
  }

  static String decodeJsonText(String raw) {
    try {
      return new ObjectMapper().readTree("\"" + raw + "\"").asText();
    } catch (Exception e) {
      return raw;
    }
  }

  public static String decodeEntities(String input) {
    return input
        .replaceAll("<[^>]+>", " ")
        .replaceAll("&amp;#(\\d+);", "&#$1;")
        .replaceAll("&#(\\d+);", "&#$1;")
        .replace("&amp;quot;", "\"")
        .replace("&quot;", "\"")
        .replace("&amp;#39;", "'")
        .replace("&#39;", "'")
        .replace("&amp;lt;", "<")
        .replace("&lt;", "<")
        .replace("&amp;gt;", ">")
        .replace("&gt;", ">")
        .replace("&amp;nbsp;", " ")
        .replace("&nbsp;", " ")
        .replace("&amp;", "&");
  }
}
