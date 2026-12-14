package com.calorie.tracker.service;

import com.calorie.tracker.dto.response.MealAnalysisResponse;
import com.calorie.tracker.dto.response.MealItemDto;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class GeminiVisionService {

    @Value("${gemini.api-key:}")
    private String apiKey;

    @Value("${gemini.model:gemini-3.1-flash-lite}")
    private String modelName;

    @Value("${gemini.fallback-models:gemini-3-flash-preview,gemini-3.1-flash-lite-preview,gemini-3.6-flash}")
    private String fallbackModels;

    @Value("${gemini.api-url:https://generativelanguage.googleapis.com/v1beta/models}")
    private String apiUrl;

    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate = createDefaultRestTemplate();

    private static RestTemplate createDefaultRestTemplate() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(4000);
        factory.setReadTimeout(12000);
        return new RestTemplate(factory);
    }

    public MealAnalysisResponse analyzeMealImage(MultipartFile imageFile, String imageUrl) {
        if (apiKey == null || apiKey.isBlank()) {
            log.warn("Gemini API key chưa được cấu hình. Sử dụng dữ liệu mô phỏng thông minh cho phát triển...");
            return getFallbackAnalysis(imageUrl);
        }

        try {
            byte[] imageBytes = imageFile.getBytes();
            String mimeType = imageFile.getContentType() != null ? imageFile.getContentType() : "image/jpeg";
            return analyzeMealImageBytes(imageBytes, mimeType, imageUrl);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể đọc dữ liệu ảnh tải lên", e);
        }
    }

    public MealAnalysisResponse analyzeMealImageBytes(byte[] imageBytes, String mimeType, String imageUrl) {
        if (apiKey == null || apiKey.isBlank()) {
            log.warn("Gemini API key chưa được cấu hình. Sử dụng dữ liệu mô phỏng thông minh cho phát triển...");
            return getFallbackAnalysis(imageUrl);
        }

        String base64Image = Base64.getEncoder().encodeToString(imageBytes);
        String resolvedMimeType = (mimeType != null && !mimeType.isBlank()) ? mimeType : "image/jpeg";

        String prompt = """
                Bạn là một chuyên gia dinh dưỡng và thị giác máy tính AI hàng đầu. Hãy quan sát thật kỹ bức ảnh món ăn này và phân tích chính xác những gì THỰC SỰ xuất hiện trong ảnh:
                1. Nhận diện chính xác tên món ăn thực tế trong ảnh (hải sản, thịt, món Việt như Phở, Bún bò, Cơm tấm, Bạch tuộc nướng, Bánh mì, Mì, Salad, v.v. — tuyệt đối không đoán mò món không có trong ảnh).
                2. Bóc tách từng thành phần/món phụ thực sự nhìn thấy trong đĩa/bát/vỉ nướng.
                3. Ước tính khối lượng thực tế (gram) theo trực quan khẩu phần.
                4. Tính toán chính xác Calories, Protein (g), Carbs (g), Fat (g), Fiber (g) cho từng thành phần và tổng bữa ăn.
                5. Đưa ra 1 lời khuyên dinh dưỡng cụ thể, tích cực và hữu ích cho đúng món ăn đó.

                Trả về kết quả DUY NHẤT dưới dạng cấu trúc JSON hợp lệ (không kèm markdown thừa, không giải thích ngoài JSON) theo mẫu sau:
                {
                  "suggestedMealName": "Tên món ăn hoặc bữa ăn",
                  "estimatedTotalCalories": 650.0,
                  "estimatedTotalProtein": 35.0,
                  "estimatedTotalCarbs": 70.0,
                  "estimatedTotalFat": 22.0,
                  "healthTip": "Lời khuyên dinh dưỡng hữu ích và thân thiện cho bữa ăn này",
                  "recognizedItems": [
                    {
                      "name": "Tên món / thành phần 1",
                      "estimatedWeightGrams": 150.0,
                      "servingSize": "1 bát / 1 đĩa / 1 phần",
                      "calories": 200.0,
                      "protein": 5.0,
                      "carbs": 40.0,
                      "fat": 1.0,
                      "fiber": 2.0,
                      "confidenceScore": 0.95
                    }
                  ]
                }
                """;

        Map<String, Object> imagePart = Map.of(
                "inline_data", Map.of(
                        "mime_type", resolvedMimeType,
                        "data", base64Image
                )
        );
        Map<String, Object> textPart = Map.of("text", prompt);
        Map<String, Object> contents = Map.of("parts", List.of(textPart, imagePart));

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(contents),
                "generationConfig", Map.of(
                        "temperature", 0.1,
                        "topK", 32,
                        "topP", 0.95,
                        "maxOutputTokens", 1024,
                        "responseMimeType", "application/json",
                        "thinkingConfig", Map.of("thinkingBudget", 0)
                )
        );

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestBody, headers);

        List<String> candidateModels = buildCandidateModels();
        String lastErrorMessage = "Không thể kết nối tới Gemini Vision API";

        for (String candidateModel : candidateModels) {
            long startMs = System.currentTimeMillis();
            String requestUrl = String.format("%s/%s:generateContent?key=%s", apiUrl, candidateModel, apiKey);
            try {
                ResponseEntity<String> response = restTemplate.postForEntity(requestUrl, entity, String.class);
                if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                    MealAnalysisResponse parsed = parseGeminiResponse(response.getBody(), imageUrl);
                    if (parsed != null) {
                        long elapsedMs = System.currentTimeMillis() - startMs;
                        log.info("Gemini Vision [{}] nhận diện thành công trong {}ms: {} ({} thành phần)",
                                candidateModel,
                                elapsedMs,
                                parsed.getSuggestedMealName(),
                                parsed.getRecognizedItems() != null ? parsed.getRecognizedItems().size() : 0);
                        return parsed;
                    }
                    lastErrorMessage = "Không thể đọc dữ liệu JSON từ model " + candidateModel;
                } else {
                    lastErrorMessage = "HTTP " + response.getStatusCode() + " từ model " + candidateModel;
                    log.warn("Gemini model [{}] trả về trạng thái {}, thử model dự phòng...", candidateModel, response.getStatusCode());
                }
            } catch (Exception e) {
                long elapsedMs = System.currentTimeMillis() - startMs;
                lastErrorMessage = e.getMessage();
                log.warn("Gemini model [{}] thất bại sau {}ms ({}), chuyển sang model dự phòng...",
                        candidateModel, elapsedMs, e.getMessage());
            }
        }

        log.error("Tất cả các model Gemini Vision ({}) đều thất bại. Lỗi cuối: {}", candidateModels, lastErrorMessage);
        throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Máy chủ AI Gemini đang quá tải tạm thời. Vui lòng thử bấm quét lại sau vài giây."
        );
    }

    private List<String> buildCandidateModels() {
        LinkedHashSet<String> models = new LinkedHashSet<>();
        if (modelName != null && !modelName.isBlank()) {
            models.add(modelName.trim());
        }
        if (fallbackModels != null && !fallbackModels.isBlank()) {
            for (String m : fallbackModels.split(",")) {
                if (m != null && !m.isBlank()) {
                    models.add(m.trim());
                }
            }
        }
        if (models.isEmpty()) {
            models.add("gemini-3.1-flash-lite");
        }
        return new ArrayList<>(models);
    }

    private MealAnalysisResponse parseGeminiResponse(String responseJson, String imageUrl) {
        try {
            JsonNode root = objectMapper.readTree(responseJson);
            JsonNode candidates = root.path("candidates");
            if (candidates.isArray() && !candidates.isEmpty()) {
                JsonNode parts = candidates.get(0).path("content").path("parts");
                if (parts.isArray() && !parts.isEmpty()) {
                    String rawText = parts.get(0).path("text").asText();
                    String cleanedJson = cleanJsonString(rawText);

                    MealAnalysisResponse analysisResponse = objectMapper.readValue(cleanedJson, MealAnalysisResponse.class);
                    if (analysisResponse == null || analysisResponse.getRecognizedItems() == null || analysisResponse.getRecognizedItems().isEmpty()) {
                        return null;
                    }
                    if (imageUrl != null) {
                        analysisResponse.setImageUrl(imageUrl);
                    }
                    analysisResponse.setRawAiResponse(rawText);
                    return analysisResponse;
                }
            }
        } catch (Exception e) {
            log.error("Lỗi parse JSON từ Gemini response: {}", e.getMessage());
        }
        return null;
    }

    private String cleanJsonString(String raw) {
        if (raw == null) {
            return "{}";
        }
        String trimmed = raw.trim();
        int firstBrace = trimmed.indexOf('{');
        int lastBrace = trimmed.lastIndexOf('}');
        if (firstBrace >= 0 && lastBrace > firstBrace) {
            return trimmed.substring(firstBrace, lastBrace + 1).trim();
        }
        if (trimmed.startsWith("```json")) {
            trimmed = trimmed.substring(7);
        } else if (trimmed.startsWith("```")) {
            trimmed = trimmed.substring(3);
        }
        if (trimmed.endsWith("```")) {
            trimmed = trimmed.substring(0, trimmed.length() - 3);
        }
        return trimmed.trim();
    }

    private MealAnalysisResponse getFallbackAnalysis(String imageUrl) {
        List<MealItemDto> mockItems = List.of(
                MealItemDto.builder()
                        .name("Cơm trắng")
                        .estimatedWeightGrams(150.0)
                        .servingSize("1 bát vừa")
                        .calories(195.0)
                        .protein(4.2)
                        .carbs(43.5)
                        .fat(0.4)
                        .fiber(0.6)
                        .confidenceScore(0.95)
                        .build(),
                MealItemDto.builder()
                        .name("Ức gà nướng thảo mộc")
                        .estimatedWeightGrams(150.0)
                        .servingSize("1 miếng lớn")
                        .calories(247.5)
                        .protein(46.5)
                        .carbs(0.0)
                        .fat(5.4)
                        .fiber(0.0)
                        .confidenceScore(0.92)
                        .build(),
                MealItemDto.builder()
                        .name("Salad rau củ & dầu ô liu")
                        .estimatedWeightGrams(100.0)
                        .servingSize("1 đĩa nhỏ")
                        .calories(85.0)
                        .protein(1.8)
                        .carbs(6.5)
                        .fat(6.0)
                        .fiber(2.8)
                        .confidenceScore(0.89)
                        .build()
        );

        double totalCalories = mockItems.stream().mapToDouble(MealItemDto::getCalories).sum();
        double totalProtein = mockItems.stream().mapToDouble(MealItemDto::getProtein).sum();
        double totalCarbs = mockItems.stream().mapToDouble(MealItemDto::getCarbs).sum();
        double totalFat = mockItems.stream().mapToDouble(MealItemDto::getFat).sum();

        return MealAnalysisResponse.builder()
                .suggestedMealName("Cơm ức gà nướng kèm Salad rau củ")
                .imageUrl(imageUrl)
                .estimatedTotalCalories(Math.round(totalCalories * 10.0) / 10.0)
                .estimatedTotalProtein(Math.round(totalProtein * 10.0) / 10.0)
                .estimatedTotalCarbs(Math.round(totalCarbs * 10.0) / 10.0)
                .estimatedTotalFat(Math.round(totalFat * 10.0) / 10.0)
                .healthTip("Bữa ăn rất cân đối! Hàm lượng protein cao hỗ trợ phục hồi và phát triển cơ bắp, kèm chất xơ dồi dào từ rau xanh giúp hệ tiêu hóa khỏe mạnh.")
                .recognizedItems(mockItems)
                .rawAiResponse("DEMO_FALLBACK_ANALYSIS")
                .build();
    }
}
