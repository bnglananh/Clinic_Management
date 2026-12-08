package vn.clinic.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Đẩy sự kiện hàng đợi thời gian thực (Server-Sent Events) xuống màn hình sảnh chờ TV,
 * Lễ tân, Bác sĩ và Cổng bệnh nhân ngay khi có thay đổi (không cần chờ polling 10-15s).
 */
@Slf4j
@Component
public class QueueEventBroadcaster {

    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L); // Không timeout cố định
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(e -> emitters.remove(emitter));

        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data(Map.of("status", "connected", "timestamp", Instant.now().toString()), MediaType.APPLICATION_JSON));
        } catch (IOException e) {
            emitters.remove(emitter);
        }
        return emitter;
    }

    public void broadcast(String action, Object payload) {
        if (emitters.isEmpty()) return;
        Map<String, Object> event = Map.of(
                "action", action,
                "timestamp", Instant.now().toString(),
                "data", payload != null ? payload : Map.of()
        );
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name("queue-update").data(event, MediaType.APPLICATION_JSON));
            } catch (Exception ex) {
                emitters.remove(emitter);
            }
        }
    }
}
