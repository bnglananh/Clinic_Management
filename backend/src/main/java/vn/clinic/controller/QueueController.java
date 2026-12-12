package vn.clinic.controller;

import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import vn.clinic.service.QueueEventBroadcaster;
import org.springframework.web.bind.annotation.*;
import vn.clinic.dto.ApiResponse;
import vn.clinic.dto.QueueSummaryDto;
import vn.clinic.dto.QueueTicketDto;
import vn.clinic.dto.UpdateQueueStatusRequest;
import vn.clinic.model.PriorityLevel;
import vn.clinic.model.QueueStatus;
import vn.clinic.security.AccessChecks;
import vn.clinic.service.QueueService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/queue")
public class QueueController {

    private final QueueService queueService;
    private QueueEventBroadcaster broadcaster;

    public QueueController(QueueService queueService) {
        this.queueService = queueService;
    }

    @Autowired(required = false)
    public void setBroadcaster(QueueEventBroadcaster broadcaster) {
        this.broadcaster = broadcaster;
    }

    /** Kênh đẩy sự kiện hàng đợi thời gian thực (Server-Sent Events) cho sảnh chờ TV và màn hình nhân viên. */
    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamQueueUpdates() {
        return broadcaster != null ? broadcaster.subscribe() : new SseEmitter(0L);
    }

    // =========================================================================
    // Lấy danh sách hàng đợi theo buồng khám, trạng thái, mức ưu tiên
    // =========================================================================

    @GetMapping
    public ResponseEntity<ApiResponse<List<QueueTicketDto>>> getQueue(
            @RequestParam(required = false) String roomName,
            @RequestParam(required = false) QueueStatus status,
            @RequestParam(required = false) PriorityLevel priority,
            @RequestParam(required = false) String date) {
        List<QueueTicketDto> list = queueService.getQueue(roomName, status, priority, date);
        return ResponseEntity.ok(ApiResponse.success(list, "Lấy danh sách hàng đợi thành công"));
    }

    // =========================================================================
    // Thống kê số lượng hàng đợi tổng hợp (Chờ khám, Đang khám, Đã khám)
    // =========================================================================

    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<QueueSummaryDto>> getQueueSummary() {
        QueueSummaryDto summary = queueService.getQueueSummary();
        return ResponseEntity.ok(ApiResponse.success(summary, "Lấy thống kê hàng đợi thành công"));
    }

    // =========================================================================
    // Bảng gọi số công khai ở sảnh chờ: chỉ số phiếu và mã bệnh nhân đã che, không lộ họ tên / SĐT
    // =========================================================================

    @GetMapping("/board")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getLobbyBoard() {
        String today = java.time.LocalDate.now().toString();
        Map<String, List<QueueTicketDto>> byRoom = new java.util.LinkedHashMap<>();
        for (QueueTicketDto t : queueService.getQueue(null, null, null, today)) {
            if (t.getRoomName() == null) continue;
            byRoom.computeIfAbsent(t.getRoomName(), k -> new java.util.ArrayList<>()).add(t);
        }
        List<Map<String, Object>> board = new java.util.ArrayList<>();
        byRoom.forEach((room, tickets) -> {
            QueueTicketDto current = tickets.stream()
                    .filter(t -> t.getStatus() == QueueStatus.IN_PROGRESS).findFirst().orElse(null);
            List<Map<String, Object>> waiting = tickets.stream()
                    .filter(t -> t.getStatus() == QueueStatus.WAITING || t.getStatus() == QueueStatus.RESULTS_READY)
                    .map(t -> {
                        Map<String, Object> m = new java.util.LinkedHashMap<>();
                        m.put("ticketNumber", t.getTicketNumber());
                        m.put("patientCodeHidden", maskCode(t.getPatientCode()));
                        m.put("estimatedTime", t.getEstimatedTime());
                        m.put("priority", t.getPriority());
                        m.put("status", t.getStatus());
                        return m;
                    })
                    .toList();
            Map<String, Object> r = new java.util.LinkedHashMap<>();
            r.put("roomName", room);
            r.put("doctorName", tickets.get(0).getDoctorName());
            r.put("currentTicket", current != null ? current.getTicketNumber() : null);
            r.put("currentSince", current != null ? current.getEstimatedTime() : null);
            r.put("waiting", waiting);
            r.put("waitingResults", tickets.stream().filter(t -> t.getStatus() == QueueStatus.WAITING_RESULTS).count());
            r.put("completed", tickets.stream().filter(t -> t.getStatus() == QueueStatus.COMPLETED).count());
            board.add(r);
        });
        return ResponseEntity.ok(ApiResponse.success(board, "Lấy bảng gọi số thành công"));
    }

    private static String maskCode(String code) {
        if (code == null || code.length() < 3) return "BN-***";
        return "BN-***" + code.substring(code.length() - 2);
    }

    // =========================================================================
    // Điều phối đưa ca ưu tiên / cấp cứu lên vị trí đầu hàng đợi
    // =========================================================================

    @PostMapping("/{id}/promote")
    public ResponseEntity<ApiResponse<QueueTicketDto>> promoteToTop(@PathVariable String id) {
        QueueTicketDto ticket = queueService.promoteToTop(id);
        return ResponseEntity.ok(ApiResponse.success(ticket, "Điều phối ưu tiên ca khám lên đầu hàng đợi thành công"));
    }

    // =========================================================================
    // Gọi bệnh nhân kế tiếp vào buồng khám
    // =========================================================================

    @PostMapping("/call-next")
    public ResponseEntity<ApiResponse<QueueTicketDto>> callNextPatient(
            @RequestBody(required = false) Map<String, String> body) {
        String roomName = body != null ? body.get("roomName") : null;
        String doctorId = body != null ? body.get("doctorId") : null;
        QueueTicketDto ticket = queueService.callNextPatient(roomName, doctorId);
        return ResponseEntity.ok(ApiResponse.success(ticket, "Gọi lượt khám kế tiếp thành công"));
    }

    // =========================================================================
    // Cập nhật trạng thái vé hàng đợi (WAITING -> IN_PROGRESS -> COMPLETED)
    // =========================================================================

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<QueueTicketDto>> updateStatus(
            @PathVariable String id,
            @Valid @RequestBody UpdateQueueStatusRequest request) {
        QueueTicketDto ticket = queueService.updateTicketStatus(id, request.getStatus());
        return ResponseEntity.ok(ApiResponse.success(ticket, "Cập nhật trạng thái vé khám thành công"));
    }

    // =========================================================================
    // Bệnh nhân theo dõi lượt khám & số thứ tự thời gian thực
    // =========================================================================

    @GetMapping("/patient/{patientId}/active")
    public ResponseEntity<ApiResponse<vn.clinic.dto.PatientQueueTrackingDto>> getPatientActiveQueue(
            @PathVariable String patientId) {
        AccessChecks.requirePatientSelfOrStaff(patientId);
        vn.clinic.dto.PatientQueueTrackingDto tracking = queueService.getPatientActiveQueue(patientId);
        return ResponseEntity.ok(ApiResponse.success(tracking, "Lấy tiến trình số thứ tự khám thành công"));
    }

    @GetMapping("/ticket/{ticketNumber}/track")
    public ResponseEntity<ApiResponse<vn.clinic.dto.PatientQueueTrackingDto>> trackTicketByNumber(
            @PathVariable String ticketNumber) {
        vn.clinic.dto.PatientQueueTrackingDto tracking = queueService.trackTicketByNumber(ticketNumber);
        AccessChecks.requirePatientSelfOrStaff(tracking.getPatientId());
        return ResponseEntity.ok(ApiResponse.success(tracking, "Tra cứu tiến trình lượt khám thành công"));
    }
}
