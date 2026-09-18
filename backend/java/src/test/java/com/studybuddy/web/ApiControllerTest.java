package com.studybuddy.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.studybuddy.service.StateService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ApiControllerTest {

  @LocalServerPort int port;
  @Autowired TestRestTemplate rest;
  @Autowired StateService state;

  private String url(String path) {
    return "http://localhost:" + port + path;
  }

  @Test
  void healthReportsTheJavaBackend() {
    ResponseEntity<String> response = rest.getForEntity(url("/api/health"), String.class);
    assertThat(response.getStatusCode().is2xxSuccessful()).isTrue();
    assertThat(response.getBody()).contains("\"backend\":\"java\"");
  }

  @Test
  void savesAndLoadsWorkspaceState() {
    HttpHeaders headers = new HttpHeaders();
    headers.setContentType(MediaType.APPLICATION_JSON);
    headers.set("x-user-id", "tester");
    String payload = "{\"schemaVersion\":1,\"workspace\":{\"id\":\"w1\"}}";

    ResponseEntity<String> put =
        rest.exchange(
            url("/api/state"), HttpMethod.PUT, new HttpEntity<>(payload, headers), String.class);
    assertThat(put.getStatusCode().is2xxSuccessful()).isTrue();
    assertThat(state.load("tester")).contains("\"w1\"");

    ResponseEntity<String> get =
        rest.exchange(
            url("/api/state"), HttpMethod.GET, new HttpEntity<>(headers), String.class);
    assertThat(get.getBody()).contains("\"schemaVersion\":1");
  }

  @Test
  void rejectsATooShortTranscript() {
    HttpHeaders headers = new HttpHeaders();
    headers.setContentType(MediaType.APPLICATION_JSON);
    String body =
        "{\"transcript\":\"too short\",\"format\":\"summary\",\"videoTitle\":\"t\"}";
    ResponseEntity<String> response =
        rest.postForEntity(url("/api/notes"), new HttpEntity<>(body, headers), String.class);
    assertThat(response.getStatusCode().value()).isEqualTo(400);
  }
}
