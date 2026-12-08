package vn.clinic.controller;

import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.clinic.dto.ApiResponse;
import vn.clinic.dto.FollowUpDueDto;
import vn.clinic.dto.NotificationDto;
import vn.clinic.dto.NotificationSummaryDto;
import vn.clinic.dto.SendNotificationRequest;
import vn.clinic.model.NotificationType;
import vn.clinic.security.AccessChecks;
import vn.clinic.service.FollowUpReminderService;
import vn.clinic.service.NotificationService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private FollowUpReminderService followUpReminderService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @Autowired(required = false)
    public void setFollowUpReminderService(FollowUpReminderService followUpReminderService) {
        this.followUpReminderService = followUpReminderService;
    }

    /** Danh sách bệnh án có hẹn tái khám nhưng bệnh nhân chưa đặt lịch hẹn mới (UC08). */
    @GetMapping("/follow-up-due")
    public ResponseEntity<ApiResponse<List<FollowUpDueDto>>> getDueFollowUps() {
        List<FollowUpDueDto> list = followUpReminderService != null
                ? followUpReminderService.findDueFollowUps() : List.of();
        return ResponseEntity.ok(ApiResponse.success(list, "Lấy danh sách bệnh nhân cần nhắc tái khám thành công"));
    }

    /** Kích hoạt gửi thông báo nhắc tái khám cho các bệnh nhân chưa được nhắc (UC08). */
    @PostMapping("/send-follow-up-reminders")
    public ResponseEntity<ApiResponse<Map<String, Object>>> sendFollowUpReminders() {
        Map<String, Object> result = followUpReminderService != null
                ? followUpReminderService.sendRemindersForDueFollowUps() : Map.of("totalDue", 0, "sentCount", 0);
        return ResponseEntity.ok(ApiResponse.success(result, "Đã gửi thông báo nhắc lịch tái khám"));
    }

    /**
     * Lấy danh sách thông báo của người dùng
     */
    @GetMapping
    public ResponseEntity<ApiResponse<List<NotificationDto>>> getNotifications(
            @RequestParam(required = false) String userId,
            @RequestParam(required = false) Boolean isRead,
            @RequestParam(required = false) NotificationType type) {
        List<NotificationDto> notifications = notificationService.getNotifications(resolveUserId(userId), isRead, type);
        return ResponseEntity.ok(ApiResponse.success(notifications, "Lấy danh sách thông báo thành công"));
    }

    /**
     * Tóm tắt thông báo và số lượng chưa đọc (phục vụ hiển thị badge chuông)
     */
    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<NotificationSummaryDto>> getNotificationSummary(
            @RequestParam(required = false) String userId) {
        NotificationSummaryDto summary = notificationService.getNotificationSummary(resolveUserId(userId));
        return ResponseEntity.ok(ApiResponse.success(summary, "Lấy tóm tắt thông báo thành công"));
    }

    /**
     * Lấy số lượng thông báo chưa đọc
     */
    @GetMapping("/unread-count")
    public ResponseEntity<ApiResponse<Map<String, Long>>> getUnreadCount(
            @RequestParam(required = false) String userId) {
        NotificationSummaryDto summary = notificationService.getNotificationSummary(resolveUserId(userId));
        return ResponseEntity.ok(ApiResponse.success(Map.of("unreadCount", summary.getUnreadCount()), "Lấy số lượng thông báo chưa đọc"));
    }

    /**
     * Ghi nhận trạng thái đã xem (đánh dấu 1 thông báo là đã đọc)
     */
    @PatchMapping("/{id}/read")
    public ResponseEntity<ApiResponse<NotificationDto>> markAsRead(
            @PathVariable String id,
            @RequestParam(required = false) String userId) {
        NotificationDto updated = notificationService.markAsRead(id, resolveUserId(userId));
        return ResponseEntity.ok(ApiResponse.success(updated, "Đánh dấu thông báo đã đọc thành công"));
    }

    /**
     * Đánh dấu tất cả thông báo là đã đọc
     */
    @PatchMapping("/mark-all-read")
    public ResponseEntity<ApiResponse<Void>> markAllAsRead(
            @RequestParam(required = false) String userId) {
        notificationService.markAllAsRead(resolveUserId(userId));
        return ResponseEntity.ok(ApiResponse.success(null, "Đã đánh dấu tất cả thông báo là đã đọc"));
    }

    /**
     * Hệ thống phát sinh và gửi thông báo mới
     */
    @PostMapping
    public ResponseEntity<ApiResponse<NotificationDto>> sendNotification(
            @Valid @RequestBody SendNotificationRequest request) {
        NotificationDto created = notificationService.sendNotification(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Gửi thông báo thành công"));
    }

    /**
     * Xóa thông báo khỏi danh sách
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteNotification(
            @PathVariable String id,
            @RequestParam(required = false) String userId) {
        notificationService.deleteNotification(id, resolveUserId(userId));
        return ResponseEntity.ok(ApiResponse.success(null, "Xóa thông báo thành công"));
    }

    /** Thông báo của chính người đăng nhập (uid trong JWT); bệnh nhân không đọc/sửa được thông báo của người khác. */
    private static String resolveUserId(String requested) {
        String caller = AccessChecks.currentUserId();
        if (requested == null || requested.isBlank()) {
            if (caller == null) {
                throw new vn.clinic.exception.BusinessRuleException("Thiếu mã người dùng.");
            }
            return caller;
        }
        AccessChecks.requirePatientSelfOrStaff(requested);
        return requested;
    }
}
