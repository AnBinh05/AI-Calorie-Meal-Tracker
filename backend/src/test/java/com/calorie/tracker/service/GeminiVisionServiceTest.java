package com.calorie.tracker.service;

import com.calorie.tracker.dto.response.MealAnalysisResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GeminiVisionServiceTest {

    @Mock
    private RestTemplate restTemplate;

    private GeminiVisionService geminiVisionService;

    @BeforeEach
    void setUp() {
        geminiVisionService = new GeminiVisionService(new ObjectMapper());
        geminiVisionService.setRestTemplate(restTemplate);
        ReflectionTestUtils.setField(geminiVisionService, "apiUrl", "https://generativelanguage.googleapis.com/v1beta/models");
        ReflectionTestUtils.setField(geminiVisionService, "modelName", "gemini-3.1-flash-lite");
        ReflectionTestUtils.setField(geminiVisionService, "fallbackModels", "gemini-3-flash-preview");
    }

    @Test
    void analyzeMealImageBytes_WhenApiKeyBlank_Throws503InsteadOfReturningMockData() {
        ReflectionTestUtils.setField(geminiVisionService, "apiKey", "");

        assertThatThrownBy(() -> geminiVisionService.analyzeMealImageBytes("fake-img".getBytes(StandardCharsets.UTF_8), "image/jpeg", null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> {
                    ResponseStatusException rse = (ResponseStatusException) ex;
                    assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(rse.getReason()).contains("GEMINI_API_KEY");
                });
    }

    @Test
    void analyzeMealImageBytes_WhenAllGeminiModelsFail_Throws503InsteadOfReturningMockData() {
        ReflectionTestUtils.setField(geminiVisionService, "apiKey", "test-key-placeholder");
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenThrow(new HttpServerErrorException(HttpStatus.SERVICE_UNAVAILABLE, "Overloaded"));

        assertThatThrownBy(() -> geminiVisionService.analyzeMealImageBytes("fake-img".getBytes(StandardCharsets.UTF_8), "image/jpeg", "https://cdn.example/img.jpg"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> {
                    ResponseStatusException rse = (ResponseStatusException) ex;
                    assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(rse.getReason()).contains("quá tải");
                });
    }

    @Test
    void analyzeMealImageBytes_WhenPrimaryModelFails_FailsOverToSecondaryModel() {
        ReflectionTestUtils.setField(geminiVisionService, "apiKey", "test-key-placeholder");

        String geminiJson = """
                {
                  "candidates": [
                    {
                      "content": {
                        "parts": [
                          {
                            "text": "{\\"suggestedMealName\\":\\"Bạch tuộc nướng sa tế\\",\\"estimatedTotalCalories\\":215.0,\\"estimatedTotalProtein\\":30.0,\\"estimatedTotalCarbs\\":8.0,\\"estimatedTotalFat\\":7.0,\\"healthTip\\":\\"Giàu đạm ít béo\\",\\"recognizedItems\\":[{\\"name\\":\\"Bạch tuộc nướng\\",\\"estimatedWeightGrams\\":150.0,\\"servingSize\\":\\"1 phần\\",\\"calories\\":215.0,\\"protein\\":30.0,\\"carbs\\":8.0,\\"fat\\":7.0,\\"fiber\\":0.0,\\"confidenceScore\\":0.95}]}"
                          }
                        ]
                      }
                    }
                  ]
                }
                """;

        when(restTemplate.postForEntity(contains("gemini-3.1-flash-lite"), any(HttpEntity.class), eq(String.class)))
                .thenThrow(new HttpServerErrorException(HttpStatus.SERVICE_UNAVAILABLE, "High demand"));
        when(restTemplate.postForEntity(contains("gemini-3-flash-preview"), any(HttpEntity.class), eq(String.class)))
                .thenReturn(ResponseEntity.ok(geminiJson));

        MealAnalysisResponse result = geminiVisionService.analyzeMealImageBytes(
                "fake-img".getBytes(StandardCharsets.UTF_8),
                "image/jpeg",
                "https://cdn.example/octopus.jpg"
        );

        assertThat(result).isNotNull();
        assertThat(result.getSuggestedMealName()).isEqualTo("Bạch tuộc nướng sa tế");
        assertThat(result.getImageUrl()).isEqualTo("https://cdn.example/octopus.jpg");
        assertThat(result.getRecognizedItems()).hasSize(1);
        assertThat(result.getRecognizedItems().get(0).getName()).isEqualTo("Bạch tuộc nướng");
    }
}
