package com.studybuddy.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.studybuddy.config.AppProperties;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import org.springframework.stereotype.Service;

/** Provider chain: request key -> GEMINI_API_KEY -> Lovable AI gateway. */
@Service
public class AiService {

  public record Result(String content, String provider) {}

  private final AppProperties properties;
  private final ObjectMapper mapper = new ObjectMapper();
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20)).build();

  public AiService(AppProperties properties) {
    this.properties = properties;
  }

  public Result generate(String system, String transcript, String requestGeminiKey) {
    String text = transcript.length() > 120_000 ? transcript.substring(0, 120_000) : transcript;
    String key =
        (requestGeminiKey != null && !requestGeminiKey.isBlank())
            ? requestGeminiKey.trim()
            : blankToNull(properties.getGeminiApiKey());

    if (key != null) {
      return new Result(callGemini(key, system, text), "gemini");
    }
    String lovable = blankToNull(properties.getLovableApiKey());
    if (lovable != null) {
      return new Result(callLovable(lovable, system, text), "builtin");
    }
    throw new IllegalStateException(
        "No AI is configured. Set GEMINI_API_KEY or LOVABLE_API_KEY, or send a key.");
  }

  private static String blankToNull(String value) {
    return (value == null || value.isBlank()) ? null : value.trim();
  }

  private String callGemini(String apiKey, String system, String transcript) {
    try {
      String body =
          mapper.writeValueAsString(
              Map.of(
                  "systemInstruction", Map.of("parts", new Object[] {Map.of("text", system)}),
                  "contents",
                      new Object[] {
                        Map.of(
                            "role",
                            "user",
                            "parts",
                            new Object[] {Map.of("text", "TRANSCRIPT:\n\n" + transcript)})
                      }));
      HttpRequest request =
          HttpRequest.newBuilder(
                  URI.create(
                      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"))
              .header("Content-Type", "application/json")
              .header("x-goog-api-key", apiKey)
              .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
              .build();
      HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() == 400 || response.statusCode() == 403) {
        throw new IllegalStateException(
            "Your Gemini API key was rejected. Check the key and try again.");
      }
      if (response.statusCode() == 429) {
        throw new IllegalStateException(
            "Your Gemini key hit its rate limit. Wait a moment and retry.");
      }
      if (response.statusCode() >= 400) {
        throw new IllegalStateException("Gemini request failed (" + response.statusCode() + ").");
      }
      JsonNode json = mapper.readTree(response.body());
      StringBuilder out = new StringBuilder();
      json.path("candidates")
          .path(0)
          .path("content")
          .path("parts")
          .forEach(part -> out.append(part.path("text").asText("")));
      if (out.toString().isBlank()) {
        throw new IllegalStateException("Gemini returned an empty response.");
      }
      return out.toString();
    } catch (IllegalStateException e) {
      throw e;
    } catch (Exception e) {
      throw new IllegalStateException("Could not reach Gemini: " + e.getMessage(), e);
    }
  }

  private String callLovable(String apiKey, String system, String transcript) {
    try {
      String body =
          mapper.writeValueAsString(
              Map.of(
                  "model", "openai/gpt-6-astra",
                  "instructions", system,
                  "input", "TRANSCRIPT:\n\n" + transcript,
                  "stream", false));
      HttpRequest request =
          HttpRequest.newBuilder(URI.create("https://ai.gateway.lovable.dev/v1/responses"))
              .header("Content-Type", "application/json")
              .header("Lovable-API-Key", apiKey)
              .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
              .build();
      HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() == 429) {
        throw new IllegalStateException("The AI is rate limited right now. Try again shortly.");
      }
      if (response.statusCode() == 402) {
        throw new IllegalStateException("The AI gateway is out of credits.");
      }
      if (response.statusCode() >= 400) {
        throw new IllegalStateException("AI gateway failed (" + response.statusCode() + ").");
      }
      JsonNode json = mapper.readTree(response.body());
      String text = json.path("output_text").asText("");
      if (text.isBlank()) {
        StringBuilder out = new StringBuilder();
        json.path("output")
            .forEach(
                item ->
                    item.path("content")
                        .forEach(part -> out.append(part.path("text").asText(""))));
        text = out.toString();
      }
      if (text.isBlank()) {
        throw new IllegalStateException("The AI returned an empty response.");
      }
      return text;
    } catch (IllegalStateException e) {
      throw e;
    } catch (Exception e) {
      throw new IllegalStateException("Could not reach the AI gateway: " + e.getMessage(), e);
    }
  }
}
