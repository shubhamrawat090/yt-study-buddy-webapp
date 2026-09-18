package com.studybuddy.service;

import java.util.Map;
import org.springframework.stereotype.Service;

/** Mirrors /shared/note-formats.ts. The transcript is never part of the prompt. */
@Service
public class PromptService {
  private static final Map<String, String> INSTRUCTIONS =
      Map.of(
          "comprehensive",
              "Write comprehensive study notes: key concepts, code snippets where relevant, architectural trade-offs, common pitfalls, and 5 interview questions with short answers.",
          "summary",
              "Write a concise summary of at most 300 words, then list the main topics as bullets.",
          "flashcards", "Write 12 flashcards as bold questions followed by concise answers.",
          "interview",
              "Write 8 likely interview questions with model answers, ordered easy to hard.",
          "cheatsheet", "Write a scannable cheat sheet of bullets, grouped under short headings.");

  public String promptFor(String format, String videoTitle) {
    String instruction = INSTRUCTIONS.get(format);
    if (instruction == null) {
      throw new IllegalArgumentException("Unknown note format: " + format);
    }
    String base =
        ("You are a study assistant. The user is learning from the YouTube lecture \"%s\". "
                + "Use only the transcript provided. Output GitHub-flavoured Markdown. "
                + "IMPORTANT: Always write the notes in English, even if the transcript is in another "
                + "language (e.g. Hindi). Translate concepts, quotes, and examples into English rather "
                + "than quoting them in the original language.")
            .formatted(videoTitle);
    return base + "\n\n" + instruction;
  }
}
