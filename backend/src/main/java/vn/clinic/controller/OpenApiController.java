package vn.clinic.controller;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.util.*;

/**
 * Tài liệu OpenAPI 3.0.3 (/v3/api-docs) và Swagger UI (/swagger-ui.html) sinh động trực tiếp
 * từ các Spring MVC @RestController của dự án (tương thích Spring Boot 4.x không cần phụ thuộc ngoài).
 */
@RestController
public class OpenApiController {

    private final RequestMappingHandlerMapping handlerMapping;

    public OpenApiController(@Qualifier("requestMappingHandlerMapping") RequestMappingHandlerMapping handlerMapping) {
        this.handlerMapping = handlerMapping;
    }

    @GetMapping(value = "/v3/api-docs", produces = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Object> openApiSpec() {
        Map<String, Object> spec = new LinkedHashMap<>();
        spec.put("openapi", "3.0.3");
        spec.put("info", Map.of(
                "title", "Smart Clinic EMR API",
                "version", "1.0.0",
                "description", "REST API hệ thống Quản lý Phòng khám Thông minh (MongoDB, Redis, Cassandra, Neo4j)"
        ));

        Map<String, Object> paths = new TreeMap<>();
        for (Map.Entry<RequestMappingInfo, HandlerMethod> entry : handlerMapping.getHandlerMethods().entrySet()) {
            Set<String> patterns = entry.getKey().getPatternValues();
            Set<RequestMethod> methods = entry.getKey().getMethodsCondition().getMethods();
            HandlerMethod hm = entry.getValue();
            String tag = hm.getBeanType().getSimpleName().replace("Controller", "");

            for (String pattern : patterns) {
                if (!pattern.startsWith("/api/")) continue;
                @SuppressWarnings("unchecked")
                Map<String, Object> pathItem = (Map<String, Object>) paths.computeIfAbsent(pattern, k -> new LinkedHashMap<>());
                for (RequestMethod m : methods) {
                    Map<String, Object> op = new LinkedHashMap<>();
                    op.put("tags", List.of(tag));
                    op.put("operationId", hm.getMethod().getName());
                    op.put("summary", tag + " · " + hm.getMethod().getName());
                    op.put("responses", Map.of(
                            "200", Map.of("description", "OK"),
                            "400", Map.of("description", "Bad Request"),
                            "401", Map.of("description", "Unauthorized"),
                            "403", Map.of("description", "Forbidden")
                    ));
                    pathItem.put(m.name().toLowerCase(Locale.ROOT), op);
                }
            }
        }
        spec.put("paths", paths);
        spec.put("components", Map.of(
                "securitySchemes", Map.of(
                        "bearerAuth", Map.of("type", "http", "scheme", "bearer", "bearerFormat", "JWT")
                )
        ));
        spec.put("security", List.of(Map.of("bearerAuth", List.of())));
        return spec;
    }

    @GetMapping(value = {"/swagger-ui.html", "/swagger-ui/index.html"}, produces = MediaType.TEXT_HTML_VALUE)
    public String swaggerUiHtml() {
        return """
                <!DOCTYPE html>
                <html lang="vi">
                <head>
                  <meta charset="UTF-8" />
                  <title>Smart Clinic EMR – OpenAPI / Swagger UI</title>
                  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
                  <style>body{margin:0;background:#f8fafc;}</style>
                </head>
                <body>
                  <div id="swagger-ui"></div>
                  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
                  <script>
                    window.onload = function() {
                      SwaggerUIBundle({ url: '/v3/api-docs', dom_id: '#swagger-ui' });
                    };
                  </script>
                </body>
                </html>
                """;
    }
}
