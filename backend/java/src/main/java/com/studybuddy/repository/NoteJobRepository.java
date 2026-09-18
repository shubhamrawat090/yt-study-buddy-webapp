package com.studybuddy.repository;

import com.studybuddy.domain.NoteJob;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NoteJobRepository extends JpaRepository<NoteJob, String> {
  Optional<NoteJob> findByIdAndUserId(String id, String userId);
}
