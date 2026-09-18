package com.studybuddy.web;

import com.studybuddy.domain.NoteJob;
import com.studybuddy.dto.Dtos.GenerateNotesRequest;
import com.studybuddy.dto.Dtos.GenerateNotesResponse;
import com.studybuddy.dto.Dtos.HealthResponse;
import com.studybuddy.dto.Dtos.NoteJobCreated;
import com.studybuddy.dto.Dtos.NoteJobView;
import com.studybuddy.dto.Dtos.PlaylistResponse;
import com.studybuddy.dto.Dtos.SaveStateResponse;
import com.studybuddy.dto.Dtos.TranscriptResponse;
import com.studybuddy.dto.Dtos.VideoMeta;
import com.studybuddy.service.AiService;
import com.studybuddy.service.NoteJobService;
import com.studybuddy.service.StateService;
import com.studybuddy.service.YoutubeService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Same routes and payloads as /backend/js. Only one backend runs at a time. */
@RestController
@RequestMapping("/api")
public class ApiController {

  private final YoutubeService youtube;
  private final AiService ai;
  private final NoteJobService noteJobs;
  private final StateService state;

  public ApiController(
      YoutubeService youtube, AiService ai, NoteJobService noteJobs, StateService state) {
    this.youtube = youtube;
    this.ai = ai;
    this.noteJobs = noteJobs;
    this.state = state;
  }

  @GetMapping("/health")
  public HealthResponse health() {
    return new HealthResponse(true, "java", "1.0.0", "jpa");
  }

  @GetMapping("/youtube/meta")
  public VideoMeta meta(@RequestParam String youtubeId) {
    return youtube.fetchVideoMeta(youtubeId);
  }

  @GetMapping("/youtube/playlist")
  public PlaylistResponse playlist(@RequestParam String playlistId) {
    return youtube.fetchPlaylist(playlistId);
  }

  @GetMapping("/youtube/transcript")
  public TranscriptResponse transcript(@RequestParam String youtubeId) {
    return youtube.fetchTranscript(youtubeId);
  }

  @PostMapping("/notes")
  public GenerateNotesResponse notes(@Valid @RequestBody GenerateNotesRequest request) {
    AiService.Result result =
        ai.generate(noteJobs.systemPrompt(request), request.transcript(), request.geminiKey());
    return new GenerateNotesResponse(result.content(), result.provider());
  }

  @PostMapping("/notes/jobs")
  public ResponseEntity<NoteJobCreated> createJob(
      @RequestHeader(value = "x-user-id", defaultValue = "local") String userId,
      @Valid @RequestBody GenerateNotesRequest request) {
    NoteJob job = noteJobs.start(userId, request);
    return ResponseEntity.accepted().body(new NoteJobCreated(job.getId(), job.getStatus()));
  }

  @GetMapping("/notes/jobs/{id}")
  public ResponseEntity<NoteJobView> job(
      @RequestHeader(value = "x-user-id", defaultValue = "local") String userId,
      @PathVariable String id) {
    return noteJobs
        .view(userId, id)
        .map(ResponseEntity::ok)
        .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).build());
  }

  @GetMapping(value = "/state", produces = MediaType.APPLICATION_JSON_VALUE)
  public ResponseEntity<String> loadState(
      @RequestHeader(value = "x-user-id", defaultValue = "local") String userId) {
    String json = state.load(userId);
    return ResponseEntity.ok(json == null ? "null" : json);
  }

  @PutMapping(value = "/state", consumes = MediaType.APPLICATION_JSON_VALUE)
  public SaveStateResponse saveState(
      @RequestHeader(value = "x-user-id", defaultValue = "local") String userId,
      @RequestBody String json) {
    return new SaveStateResponse(true, state.save(userId, json));
  }
}
