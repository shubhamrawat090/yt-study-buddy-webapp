package com.studybuddy.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class PromptServiceTest {
  private final PromptService prompts = new PromptService();

  @Test
  void alwaysAsksForEnglishAndNeverIncludesTheTranscript() {
    String prompt = prompts.promptFor("summary", "Intro to Spring Boot");
    assertThat(prompt).contains("Always write the notes in English");
    assertThat(prompt).contains("Intro to Spring Boot");
    assertThat(prompt).doesNotContain("TRANSCRIPT:");
  }

  @Test
  void variesByFormat() {
    assertThat(prompts.promptFor("flashcards", "x")).contains("flashcards");
    assertThat(prompts.promptFor("cheatsheet", "x")).contains("cheat sheet");
  }

  @Test
  void rejectsUnknownFormat() {
    assertThatThrownBy(() -> prompts.promptFor("nope", "x"))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
