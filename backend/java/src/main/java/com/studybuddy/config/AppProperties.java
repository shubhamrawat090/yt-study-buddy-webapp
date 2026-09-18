package com.studybuddy.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "studybuddy")
public class AppProperties {
  private String corsOrigins = "http://localhost:8080";
  private String geminiApiKey = "";
  private String lovableApiKey = "";

  public String getCorsOrigins() {
    return corsOrigins;
  }

  public void setCorsOrigins(String corsOrigins) {
    this.corsOrigins = corsOrigins;
  }

  public String getGeminiApiKey() {
    return geminiApiKey;
  }

  public void setGeminiApiKey(String geminiApiKey) {
    this.geminiApiKey = geminiApiKey;
  }

  public String getLovableApiKey() {
    return lovableApiKey;
  }

  public void setLovableApiKey(String lovableApiKey) {
    this.lovableApiKey = lovableApiKey;
  }
}
