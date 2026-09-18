package com.studybuddy.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class YoutubeServiceTest {

  @Test
  void parsesClockDurations() {
    assertThat(YoutubeService.clockToSeconds("1:02:03")).isEqualTo(3723);
    assertThat(YoutubeService.clockToSeconds(null)).isZero();
  }

  @Test
  void decodesCaptionEntitiesAndStripsTags() {
    assertThat(YoutubeService.decodeEntities("a &amp;quot;b&amp;quot; <b>c</b>").trim())
        .isEqualTo("a \"b\"  c");
  }
}
