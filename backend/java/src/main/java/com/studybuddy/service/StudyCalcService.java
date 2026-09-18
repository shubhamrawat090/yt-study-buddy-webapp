package com.studybuddy.service;

import org.springframework.stereotype.Service;

/** Mirrors /shared/study-calc.ts so both backends agree on the study plan maths. */
@Service
public class StudyCalcService {

  public long watchTimeAtSpeed(long totalSeconds, double speed) {
    if (speed <= 0) return totalSeconds;
    return Math.round(totalSeconds / speed);
  }

  public long daysNeeded(long remainingSeconds, double speed, int dailyMinutes) {
    long dailySeconds = Math.max(1, dailyMinutes) * 60L;
    return (long) Math.ceil(watchTimeAtSpeed(remainingSeconds, speed) / (double) dailySeconds);
  }

  public int completionPercent(long totalSeconds, long watchedSeconds) {
    if (totalSeconds == 0) return 0;
    return (int) Math.round(watchedSeconds * 100.0 / totalSeconds);
  }
}
