package com.studybuddy.service;

import com.studybuddy.domain.NoteJob;
import com.studybuddy.dto.Dtos.GenerateNotesRequest;
import com.studybuddy.dto.Dtos.NoteJobView;
import com.studybuddy.repository.Repositories.NoteJobRepository;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import org.springframework.stereotype.Service;

@Service
public class NoteJobService {
  private final NoteJobRepository jobs;
  private final AiService ai;
  private final PromptService prompts;

  public NoteJobService(NoteJobRepository jobs, AiService ai, PromptService prompts) {
    this.jobs = jobs;
    this.ai = ai;
    this.prompts = prompts;
  }

  public String systemPrompt(GenerateNotesRequest request) {
    if (request.prompt() != null && !request.prompt().isBlank()) return request.prompt().trim();
    return prompts.promptFor(request.format(), request.videoTitle());
  }

  public NoteJob start(String userId, GenerateNotesRequest request) {
    NoteJob job = jobs.save(new NoteJob(UUID.randomUUID().toString(), userId, "running"));
    String system = systemPrompt(request);
    CompletableFuture.runAsync(
        () -> {
          try {
            AiService.Result result = ai.generate(system, request.transcript(), request.geminiKey());
            job.succeed(result.content(), result.provider());
          } catch (RuntimeException e) {
            job.fail(e.getMessage() == null ? "Note generation failed." : e.getMessage());
          }
          jobs.save(job);
        });
    return job;
  }

  public Optional<NoteJobView> view(String userId, String id) {
    return jobs.findByIdAndUserId(id, userId)
        .map(
            job ->
                new NoteJobView(
                    job.getId(),
                    job.getStatus(),
                    job.getError(),
                    job.getResultContent(),
                    job.getResultProvider(),
                    job.getUpdatedAt().toString()));
  }
}
