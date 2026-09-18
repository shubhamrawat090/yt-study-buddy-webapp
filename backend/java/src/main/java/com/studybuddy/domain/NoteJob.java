package com.studybuddy.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "note_jobs")
public class NoteJob {
  @Id private String id;

  @Column(name = "user_id", nullable = false)
  private String userId;

  @Column(nullable = false)
  private String status;

  @Column(columnDefinition = "text")
  private String error;

  @Lob
  @Column(name = "result_content", columnDefinition = "text")
  private String resultContent;

  @Column(name = "result_provider")
  private String resultProvider;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt = Instant.now();

  protected NoteJob() {}

  public NoteJob(String id, String userId, String status) {
    this.id = id;
    this.userId = userId;
    this.status = status;
  }

  public String getId() {
    return id;
  }

  public String getUserId() {
    return userId;
  }

  public String getStatus() {
    return status;
  }

  public String getError() {
    return error;
  }

  public String getResultContent() {
    return resultContent;
  }

  public String getResultProvider() {
    return resultProvider;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }

  public void succeed(String content, String provider) {
    this.status = "done";
    this.resultContent = content;
    this.resultProvider = provider;
    this.updatedAt = Instant.now();
  }

  public void fail(String message) {
    this.status = "failed";
    this.error = message;
    this.updatedAt = Instant.now();
  }
}
