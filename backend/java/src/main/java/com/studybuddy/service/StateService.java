package com.studybuddy.service;

import com.studybuddy.domain.StudyState;
import com.studybuddy.repository.Repositories.StudyStateRepository;
import java.time.Instant;
import org.springframework.stereotype.Service;

@Service
public class StateService {
  private final StudyStateRepository states;

  public StateService(StudyStateRepository states) {
    this.states = states;
  }

  public String load(String userId) {
    return states.findById(userId).map(StudyState::getData).orElse(null);
  }

  public String save(String userId, String json) {
    StudyState state =
        states
            .findById(userId)
            .map(
                existing -> {
                  existing.setData(json);
                  return existing;
                })
            .orElseGet(() -> new StudyState(userId, json));
    states.save(state);
    return Instant.now().toString();
  }
}
