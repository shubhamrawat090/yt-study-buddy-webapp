package com.studybuddy.service;

import com.studybuddy.dto.Dtos.TranscriptResponse;

/** Provider-independent transcript contract for the Java backend. */
public interface TranscriptProvider {
  TranscriptResponse getTranscript(String videoId);
}
