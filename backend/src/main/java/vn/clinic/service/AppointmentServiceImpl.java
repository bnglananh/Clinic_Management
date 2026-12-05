package vn.clinic.service;

import vn.clinic.audit.Audited;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import vn.clinic.dto.*;
import vn.clinic.exception.BusinessRuleException;
import vn.clinic.exception.ResourceNotFoundException;
import vn.clinic.model.Appointment;
import vn.clinic.model.AppointmentStatus;
import vn.clinic.model.NotificationType;
import vn.clinic.repository.AppointmentRepository;
import vn.clinic.repository.PatientProfileRepository;
import vn.clinic.store.Leaderboard;
import vn.clinic.store.SlotLockStore;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
public class AppointmentServiceImpl implements AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final NotificationService notificationService;
    private final SlotLockStore slotLockStore;
    private final Leaderboard leaderboard;

    static final Duration SLOT_HOLD_TTL = Duration.ofMinutes(10);

    public AppointmentServiceImpl(
            AppointmentRepository appointmentRepository,
            PatientProfileRepository patientProfileRepository,
            NotificationService notificationService,
            SlotLockStore slotLockStore,
            Leaderboard leaderboard) {
        this.appointmentRepository = appointmentRepository;
        this.patientProfileRepository = patientProfileRepository;
        this.notificationService = notificationService;
        this.slotLockStore = slotLockStore;
        this.leaderboard = leaderboard;
    }

    @Override
    public List<AppointmentDto> getAppointments(String date, String doctorId, AppointmentStatus status, String patientId, String query) {
        return appointmentRepository.search(date, doctorId, status, patientId, query).stream()
                .map(AppointmentDto::fromEntity)
                .toList();
    }

    @Override
    public AppointmentDto getAppointmentById(String id) {
        Appointment apt = findOrThrow(id);
        return AppointmentDto.fromEntity(apt);
    }

    @Override
    public AppointmentDto getAppointmentByCode(String code) {
        Appointment apt = appointmentRepository.findByAppointmentCode(code)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch hẹn với mã: " + code));
        return AppointmentDto.fromEntity(apt);
    }

    @Override
    public List<AppointmentDto> getAppointmentsByPatientId(String patientId) {
        return appointmentRepository.findByPatientId(patientId).stream()
                .map(AppointmentDto::fromEntity)
                .toList();
    }

    @Audited(entity = "APPOINTMENT", action = "CREATE", summary = "Đặt lịch hẹn khám")
    @Override
    public AppointmentDto createAppointment(CreateAppointmentRequest request) {
        try {
            java.time.LocalDate parsedDate = java.time.LocalDate.parse(request.getAppointmentDate());
            if (parsedDate.isBefore(java.time.LocalDate.now())) {
                throw new BusinessRuleException("Không thể đặt lịch hẹn cho ngày trong quá khứ.");
            }
        } catch (java.time.format.DateTimeParseException e) {
            throw new BusinessRuleException("Định dạng ngày khám không hợp lệ (YYYY-MM-DD).");
        }
        AppointmentRules.requireNotStarted(request.getAppointmentDate(), request.getTimeSlot(), java.time.LocalDateTime.now());

        // Kiểm tra xung đột lịch làm việc và chống đặt trùng khung giờ
        boolean slotBusy = appointmentRepository.existsByDoctorIdAndAppointmentDateAndTimeSlotAndStatusNot(
                request.getDoctorId(),
                request.getAppointmentDate(),
                request.getTimeSlot(),
                AppointmentStatus.CANCELLED
        );
        if (slotBusy) {
            throw new BusinessRuleException(
                    String.format("Bác sĩ đã có lịch hẹn trong khung giờ %s ngày %s. Vui lòng chọn khung giờ khác.",
                            request.getTimeSlot(), request.getAppointmentDate())
            );
        }

        // Khung giờ đang được người khác giữ chỗ (khóa Redis 10 phút) thì không cho đặt
        String owner = lockOwnerOf(request);
        Optional<String> holder = slotLockStore.currentOwner(
                request.getDoctorId(), request.getAppointmentDate(), request.getTimeSlot());
        if (holder.isPresent() && !holder.get().equals(owner)) {
            throw new BusinessRuleException(String.format(
                    "Khung giờ %s ngày %s đang được một bệnh nhân khác giữ chỗ. Vui lòng chọn khung giờ khác hoặc thử lại sau ít phút.",
                    request.getTimeSlot(), request.getAppointmentDate()));
        }

        // Liên kết hồ sơ bệnh nhân: theo mã nếu có, nếu không thì tìm theo số điện thoại
        String patientId = blankToNull(request.getPatientId());
        String patientCode = blankToNull(request.getPatientCode());
        Optional<vn.clinic.model.PatientProfile> profile = patientId != null
                ? patientProfileRepository.findById(patientId)
                : patientProfileRepository.findByPhone(request.getPhone());
        if (profile.isPresent()) {
            patientId = profile.get().getId();
            if (patientCode == null) patientCode = profile.get().getPatientCode();
        }

        long nextIndex = appointmentRepository.count() + 1;
        String appointmentCode = String.format("LH-2026-%04d", nextIndex);
        String nowIso = LocalDateTime.now().format(DateTimeFormatter.ISO_DATE_TIME);

        Appointment newApt = Appointment.builder()
                .id("apt-" + System.currentTimeMillis())
                .appointmentCode(appointmentCode)
                .patientId(patientId != null ? patientId : "pat-" + System.currentTimeMillis())
                .patientCode(patientCode != null ? patientCode : "BN-2026-" + String.format("%04d", nextIndex + 800))
                .patientName(request.getPatientName().trim())
                .phone(request.getPhone().trim())
                .department(request.getDepartment().trim())
                .doctorId(request.getDoctorId().trim())
                .doctorName(request.getDoctorName() != null ? request.getDoctorName().trim() : "Bác sĩ phụ trách")
                .appointmentDate(request.getAppointmentDate().trim())
                .timeSlot(request.getTimeSlot().trim())
                .reasonForVisit(request.getReasonForVisit().trim())
                .status(AppointmentStatus.CONFIRMED)
                .createdAt(nowIso)
                .notes(request.getNotes())
                .build();

        Appointment saved = appointmentRepository.save(newApt);

        // Đặt xong thì nhả khóa giữ chỗ và cộng điểm bảng xếp hạng bác sĩ của tháng
        slotLockStore.release(saved.getDoctorId(), saved.getAppointmentDate(), saved.getTimeSlot(), owner);
        if (saved.getAppointmentDate().length() >= 7) {
            leaderboard.increment(Leaderboard.doctorBookings(saved.getAppointmentDate().substring(0, 7)),
                    saved.getDoctorName(), 1);
        }
        log.info("Created appointment: code={}, patient={}, doctor={}, date={}, slot={}",
                saved.getAppointmentCode(), saved.getPatientName(), saved.getDoctorName(), saved.getAppointmentDate(), saved.getTimeSlot());

        // Gửi thông báo xác nhận đặt lịch hẹn cho bệnh nhân
        try {
            notificationService.sendNotification(SendNotificationRequest.builder()
                    .userId(saved.getPatientId())
                    .title("Xác nhận lịch hẹn khám thành công")
                    .content(String.format("Lịch hẹn %s vào lúc %s ngày %s với %s tại %s đã được xác nhận thành công.",
                            saved.getAppointmentCode(), saved.getTimeSlot(), saved.getAppointmentDate(), saved.getDoctorName(), saved.getDepartment()))
                    .type(NotificationType.APPOINTMENT)
                    .referenceId(saved.getId())
                    .build());
        } catch (Exception e) {
            log.warn("Could not dispatch notification for appointment {}: {}", saved.getId(), e.getMessage());
        }

        return AppointmentDto.fromEntity(saved);
    }

    @Audited(entity = "APPOINTMENT", action = "RESCHEDULE", id = "id", summary = "Dời lịch hẹn")
    @Override
    public AppointmentDto rescheduleAppointment(String id, RescheduleAppointmentRequest request) {
        Appointment apt = findOrThrow(id);

        // Chỉ cho phép dời lịch khi chưa check-in và chưa bị hủy
        if (apt.getStatus() == AppointmentStatus.CHECKED_IN) {
            throw new BusinessRuleException("Không thể dời lịch hẹn đã được tiếp nhận khám tại quầy.");
        }
        if (apt.getStatus() == AppointmentStatus.CANCELLED) {
            throw new BusinessRuleException("Không thể dời lịch hẹn đã bị hủy trước đó.");
        }

        AppointmentRules.requireNotStarted(request.getNewAppointmentDate(), request.getNewTimeSlot(), java.time.LocalDateTime.now());

        // Kiểm tra xung đột khung giờ mới
        boolean slotBusy = appointmentRepository.existsByDoctorIdAndAppointmentDateAndTimeSlotAndStatusNot(
                apt.getDoctorId(),
                request.getNewAppointmentDate(),
                request.getNewTimeSlot(),
                AppointmentStatus.CANCELLED
        );
        if (slotBusy) {
            throw new BusinessRuleException(
                    String.format("Khung giờ %s ngày %s của bác sĩ đã có bệnh nhân khác đặt hẹn. Vui lòng chọn giờ khác.",
                            request.getNewTimeSlot(), request.getNewAppointmentDate())
            );
        }

        String oldDate = apt.getAppointmentDate();
        String oldSlot = apt.getTimeSlot();
        apt.setAppointmentDate(request.getNewAppointmentDate().trim());
        apt.setTimeSlot(request.getNewTimeSlot().trim());
        apt.setStatus(AppointmentStatus.CONFIRMED);
        if (request.getReason() != null && !request.getReason().isBlank()) {
            String note = apt.getNotes() != null ? apt.getNotes() + " | Dời lịch: " + request.getReason() : "Dời lịch: " + request.getReason();
            apt.setNotes(note);
        }

        Appointment updated = appointmentRepository.save(apt);
        log.info("Rescheduled appointment {}: from {} {} -> {} {}",
                apt.getAppointmentCode(), oldDate, oldSlot, updated.getAppointmentDate(), updated.getTimeSlot());

        // Bắn thông báo cập nhật lịch hẹn
        try {
            notificationService.sendNotification(SendNotificationRequest.builder()
                    .userId(updated.getPatientId())
                    .title("Thông báo dời lịch hẹn khám")
                    .content(String.format("Lịch hẹn %s đã được dời thành công sang %s ngày %s.",
                            updated.getAppointmentCode(), updated.getTimeSlot(), updated.getAppointmentDate()))
                    .type(NotificationType.APPOINTMENT)
                    .referenceId(updated.getId())
                    .build());
        } catch (Exception e) {
            log.warn("Could not dispatch reschedule notification: {}", e.getMessage());
        }

        return AppointmentDto.fromEntity(updated);
    }

    @Audited(entity = "APPOINTMENT", action = "CANCEL", id = "id", summary = "Hủy lịch hẹn")
    @Override
    public AppointmentDto cancelAppointment(String id, CancelAppointmentRequest request) {
        Appointment apt = findOrThrow(id);

        if (apt.getStatus() == AppointmentStatus.CHECKED_IN) {
            throw new BusinessRuleException("Không thể hủy lịch hẹn đã được tiếp nhận khám tại quầy phòng khám.");
        }
        if (apt.getStatus() == AppointmentStatus.CANCELLED) {
            return AppointmentDto.fromEntity(apt); // Idempotent
        }

        apt.setStatus(AppointmentStatus.CANCELLED);
        if (request != null && request.getReason() != null && !request.getReason().isBlank()) {
            apt.setCancelReason(request.getReason().trim());
        }

        Appointment updated = appointmentRepository.save(apt);
        log.info("Cancelled appointment: code={}, reason={}", updated.getAppointmentCode(), updated.getCancelReason());

        // Bắn thông báo hủy lịch hẹn
        try {
            notificationService.sendNotification(SendNotificationRequest.builder()
                    .userId(updated.getPatientId())
                    .title("Xác nhận hủy lịch hẹn khám")
                    .content(String.format("Lịch hẹn %s vào ngày %s đã được hủy thành công theo yêu cầu.",
                            updated.getAppointmentCode(), updated.getAppointmentDate()))
                    .type(NotificationType.APPOINTMENT)
                    .referenceId(updated.getId())
                    .build());
        } catch (Exception e) {
            log.warn("Could not dispatch cancel notification: {}", e.getMessage());
        }

        return AppointmentDto.fromEntity(updated);
    }

    private Appointment findOrThrow(String id) {
        return appointmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch hẹn với mã ID: " + id));
    }

    @Override
    public SlotLockDto lockSlot(SlotLockRequest request) {
        boolean booked = appointmentRepository.existsByDoctorIdAndAppointmentDateAndTimeSlotAndStatusNot(
                request.getDoctorId(), request.getAppointmentDate(), request.getTimeSlot(), AppointmentStatus.CANCELLED);
        if (booked) {
            throw new BusinessRuleException("Khung giờ này đã có lịch hẹn. Vui lòng chọn khung giờ khác.");
        }
        boolean acquired = slotLockStore.tryLock(request.getDoctorId(), request.getAppointmentDate(),
                request.getTimeSlot(), request.getOwnerId(), SLOT_HOLD_TTL);
        if (!acquired) {
            long wait = slotLockStore.remainingSeconds(request.getDoctorId(), request.getAppointmentDate(), request.getTimeSlot());
            throw new BusinessRuleException(String.format(
                    "Khung giờ đang được bệnh nhân khác giữ chỗ (còn khoảng %d giây). Vui lòng chọn khung giờ khác.", Math.max(wait, 0)));
        }
        return SlotLockDto.builder()
                .doctorId(request.getDoctorId())
                .appointmentDate(request.getAppointmentDate())
                .timeSlot(request.getTimeSlot())
                .ownerId(request.getOwnerId())
                .expiresInSeconds(slotLockStore.remainingSeconds(
                        request.getDoctorId(), request.getAppointmentDate(), request.getTimeSlot()))
                .build();
    }

    @Override
    public void releaseSlot(SlotLockRequest request) {
        slotLockStore.release(request.getDoctorId(), request.getAppointmentDate(), request.getTimeSlot(), request.getOwnerId());
    }

    @Override
    public List<LeaderboardEntryDto> getDoctorLeaderboard(String yearMonth, int limit) {
        String month = (yearMonth == null || yearMonth.isBlank()) ? YearMonth.now().toString() : YearMonth.parse(yearMonth).toString();
        List<Leaderboard.Entry> top = leaderboard.top(Leaderboard.doctorBookings(month), limit);
        List<LeaderboardEntryDto> result = new ArrayList<>();
        for (int i = 0; i < top.size(); i++) {
            result.add(LeaderboardEntryDto.builder()
                    .rank(i + 1).name(top.get(i).member()).score(Math.round(top.get(i).score())).build());
        }
        return result;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    /** Người giữ chỗ = mã bệnh nhân, hoặc số điện thoại khi lễ tân đặt hộ khách chưa có hồ sơ. */
    private static String lockOwnerOf(CreateAppointmentRequest request) {
        return (request.getPatientId() != null && !request.getPatientId().isBlank())
                ? request.getPatientId() : request.getPhone().trim();
    }
}
