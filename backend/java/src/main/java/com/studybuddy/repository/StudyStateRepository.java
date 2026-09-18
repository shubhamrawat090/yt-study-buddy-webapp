package com.studybuddy.repository;

import com.studybuddy.domain.StudyState;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudyStateRepository extends JpaRepository<StudyState, String> {}
