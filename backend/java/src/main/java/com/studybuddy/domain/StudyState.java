package com.studybuddy.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;
import java.time.Instant;

/** One saved workspace per user. The payload is the JSON the frontend sends. */
@Entity
@Table(name = "study_state")
public class StudyState {
  @Id
  @Column(name = "user_id")
  private String userId;

  @Lob
  @Column(name = "data", nullable = false, columnDefinition = "text")
  private String data;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt = Instant.now();

  protected StudyState() {}

  public StudyState(String userId, String data) {
    this.userId = userId;
    this.data = data;
  }

  public String getUserId() {
    return userId;
  }

  public String getData() {
    return data;
  }

  public void setData(String data) {
    this.data = data;
    this.updatedAt = Instant.now();
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }
}
