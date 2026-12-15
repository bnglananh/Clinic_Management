package vn.clinic.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.clinic.dto.*;
import vn.clinic.model.AppointmentStatus;
import vn.clinic.service.AppointmentService;

import java.util.List;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;

    public AppointmentController(AppointmentService appointmentService) {
        this.appointmentService = appointmentService;
    }

    // =========================================================================
    // Quản lý lịch hẹn phòng khám & Tra cứu danh sách lịch hẹn
    // =========================================================================

    @GetMapping
    public ResponseEntity<ApiResponse<List<AppointmentDto>>> getAppointments(
            @RequestParam(required = false) String date,
            @RequestParam(required = false) String doctorId,
            @RequestParam(required = false) AppointmentStatus status,
            @RequestParam(required = false) String patientId,
            @RequestParam(required = false) String q) {
        if (vn.clinic.security.AccessChecks.isPatientCaller()) {
            String ownerId = vn.clinic.security.AccessChecks.currentUserId();
            vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(patientId == null ? ownerId : patientId);
            patientId = ownerId;
        }
        List<AppointmentDto> list = appointmentService.getAppointments(date, doctorId, status, patientId, q);
        return ResponseEntity.ok(ApiResponse.success(list, "Lấy danh sách lịch hẹn thành công"));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<AppointmentDto>> getAppointmentById(@PathVariable String id) {
        AppointmentDto appointment = appointmentService.getAppointmentById(id);
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(appointment.getPatientId());
        return ResponseEntity.ok(ApiResponse.success(appointment, "Lấy chi tiết lịch hẹn thành công"));
    }

    @GetMapping("/code/{code}")
    public ResponseEntity<ApiResponse<AppointmentDto>> getAppointmentByCode(@PathVariable String code) {
        AppointmentDto appointment = appointmentService.getAppointmentByCode(code);
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(appointment.getPatientId());
        return ResponseEntity.ok(ApiResponse.success(appointment, "Tra cứu lịch hẹn theo mã thành công"));
    }

    // =========================================================================
    // Tra cứu lịch hẹn của bệnh nhân
    // =========================================================================

    @GetMapping("/patient/{patientId}")
    public ResponseEntity<ApiResponse<List<AppointmentDto>>> getPatientAppointments(@PathVariable String patientId) {
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(patientId);
        List<AppointmentDto> list = appointmentService.getAppointmentsByPatientId(patientId);
        return ResponseEntity.ok(ApiResponse.success(list, "Lấy danh sách lịch hẹn của bệnh nhân thành công"));
    }

    // =========================================================================
    // Đặt lịch hẹn mới (Bệnh nhân trực tuyến hoặc Lễ tân tại quầy)
    // =========================================================================

    @PostMapping
    public ResponseEntity<ApiResponse<AppointmentDto>> createAppointment(
            @Valid @RequestBody CreateAppointmentRequest request) {
        if (vn.clinic.security.AccessChecks.isPatientCaller()) {
            vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(request.getPatientId());
        }
        AppointmentDto created = appointmentService.createAppointment(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Đặt lịch hẹn khám thành công"));
    }

    // =========================================================================
    // Dời lịch hẹn (Reschedule)
    // =========================================================================

    @PutMapping("/{id}/reschedule")
    public ResponseEntity<ApiResponse<AppointmentDto>> rescheduleAppointment(
            @PathVariable String id,
            @Valid @RequestBody RescheduleAppointmentRequest request) {
        AppointmentDto existing = appointmentService.getAppointmentById(id);
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(existing.getPatientId());
        requireOnlineChangeWindowForPatient(existing);
        AppointmentDto updated = appointmentService.rescheduleAppointment(id, request);
        return ResponseEntity.ok(ApiResponse.success(updated, "Dời lịch hẹn khám thành công"));
    }

    // =========================================================================
    // Hủy lịch hẹn (Cancel)
    // =========================================================================

    @PutMapping("/{id}/cancel")
    public ResponseEntity<ApiResponse<AppointmentDto>> cancelAppointment(
            @PathVariable String id,
            @RequestBody(required = false) CancelAppointmentRequest request) {
        AppointmentDto existing = appointmentService.getAppointmentById(id);
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(existing.getPatientId());
        requireOnlineChangeWindowForPatient(existing);
        AppointmentDto updated = appointmentService.cancelAppointment(id, request);
        return ResponseEntity.ok(ApiResponse.success(updated, "Hủy lịch hẹn thành công"));
    }

    /**
     * BR-29: bệnh nhân chỉ tự dời/hủy được khi còn ít nhất 2 giờ trước giờ hẹn; lịch đã check-in hoặc
     * đã hủy để service báo lỗi riêng. Nhân viên (lễ tân, bác sĩ, quản trị) không bị giới hạn.
     */
    private static void requireOnlineChangeWindowForPatient(AppointmentDto existing) {
        if (!vn.clinic.security.AccessChecks.isPatientCaller()
                || existing.getStatus() == AppointmentStatus.CHECKED_IN
                || existing.getStatus() == AppointmentStatus.CANCELLED) {
            return;
        }
        vn.clinic.service.AppointmentRules.requireOnlineChangeWindow(
                existing.getAppointmentDate(), existing.getTimeSlot(), java.time.LocalDateTime.now());
    }

    // =========================================================================
    // Giữ chỗ khung giờ (Redis TTL 10 phút) & bảng xếp hạng bác sĩ (Redis ZSET)
    // =========================================================================
    @PostMapping("/slot-locks")
    public ResponseEntity<ApiResponse<SlotLockDto>> lockSlot(@Valid @RequestBody SlotLockRequest request) {
        if (vn.clinic.security.AccessChecks.isPatientCaller()) {
            request.setOwnerId(vn.clinic.security.AccessChecks.currentUserId());
        }
        SlotLockDto lock = appointmentService.lockSlot(request);
        return ResponseEntity.ok(ApiResponse.success(lock, "Đã giữ chỗ khung giờ trong 10 phút"));
    }

    @PostMapping("/slot-locks/release")
    public ResponseEntity<ApiResponse<Void>> releaseSlot(@Valid @RequestBody SlotLockRequest request) {
        if (vn.clinic.security.AccessChecks.isPatientCaller()) {
            request.setOwnerId(vn.clinic.security.AccessChecks.currentUserId());
        }
        appointmentService.releaseSlot(request);
        return ResponseEntity.ok(ApiResponse.success(null, "Đã nhả khung giờ"));
    }

    @GetMapping("/leaderboard/doctors")
    public ResponseEntity<ApiResponse<List<LeaderboardEntryDto>>> doctorLeaderboard(
            @RequestParam(required = false) String month,
            @RequestParam(defaultValue = "5") int limit) {
        return ResponseEntity.ok(ApiResponse.success(
                appointmentService.getDoctorLeaderboard(month, limit), "Bảng xếp hạng bác sĩ theo lượt đặt lịch"));
    }

    /** Danh sách bác sĩ khám lâm sàng từ MongoDB (phục vụ đặt lịch & trang công khai). */
    @GetMapping("/doctors")
    public ResponseEntity<ApiResponse<List<BookingDoctorDto>>> getBookingDoctors() {
        return ResponseEntity.ok(ApiResponse.success(
                appointmentService.getBookingDoctors(), "Lấy danh sách bác sĩ khám bệnh thành công"));
    }

    /** Danh sách khung giờ 15 phút kèm trạng thái trống/đã đặt/đang giữ chỗ từ MongoDB + Redis. */
    @GetMapping("/slots")
    public ResponseEntity<ApiResponse<List<TimeSlotAvailabilityDto>>> getAvailableSlots(
            @RequestParam String doctorId,
            @RequestParam String date,
            @RequestParam(required = false) String ownerId) {
        return ResponseEntity.ok(ApiResponse.success(
                appointmentService.getAvailableSlots(doctorId, date, ownerId),
                "Lấy danh sách khung giờ 15 phút thành công"));
    }

    /** Gợi ý bác sĩ cùng khoa đang trống và khung giờ 15 phút gần nhất cho khách vãng lai. */
    @GetMapping("/nearest-available")
    public ResponseEntity<ApiResponse<NearestSlotSuggestionDto>> getNearestAvailable(
            @RequestParam String department,
            @RequestParam(required = false) String date) {
        NearestSlotSuggestionDto suggestion = appointmentService.findNearestAvailable(department, date);
        String msg = suggestion != null
                ? "Đã tìm thấy lịch trống gần nhất"
                : "Hôm nay không còn khung giờ trống trong chuyên khoa này";
        return ResponseEntity.ok(ApiResponse.success(suggestion, msg));
    }
}
