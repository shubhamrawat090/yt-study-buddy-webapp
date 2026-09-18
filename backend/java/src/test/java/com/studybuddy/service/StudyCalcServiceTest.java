package com.studybuddy.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class StudyCalcServiceTest {
  private final StudyCalcService calc = new StudyCalcService();

  @Test
  void scalesWatchTimeBySpeed() {
    assertThat(calc.watchTimeAtSpeed(3600, 2)).isEqualTo(1800);
    assertThat(calc.watchTimeAtSpeed(3600, 0)).isEqualTo(3600);
  }

  @Test
  void roundsDaysUp() {
    assertThat(calc.daysNeeded(3600, 1, 30)).isEqualTo(2);
  }

  @Test
  void completionPercent() {
    assertThat(calc.completionPercent(1200, 600)).isEqualTo(50);
    assertThat(calc.completionPercent(0, 0)).isZero();
  }
}
