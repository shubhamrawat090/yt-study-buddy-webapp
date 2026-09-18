package com.studybuddy.repository;

import com.studybuddy.domain.NoteJob;
import com.studybuddy.domain.StudyState;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public final class Repositories {
  private Repositories() {}

  public interface StudyStateRepository extends JpaRepository<StudyState, String> {}

  public interface NoteJobRepository extends JpaRepository<NoteJob, String> {
    Optional<NoteJob> findByIdAndUserId(String id, String userId);
  }
}
