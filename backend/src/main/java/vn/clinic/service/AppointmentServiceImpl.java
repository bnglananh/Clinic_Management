package vn.clinic.service;

import vn.clinic.audit.Audited;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import vn.clinic.dto.*;
import vn.clinic.exception.BusinessRuleException;
import vn.clinic.exception.ResourceNotFoundException;
import vn.clinic.model.AccountStatus;
import vn.clinic.model.Appointment;
import vn.clinic.model.AppointmentStatus;
import vn.clinic.model.DoctorSchedule;
import vn.clinic.model.MedicalService;
import vn.clinic.model.NotificationType;
import vn.clinic.model.QueueStatus;
import vn.clinic.model.QueueTicket;
import vn.clinic.model.StaffAccount;
import vn.clinic.model.UserRole;
import vn.clinic.model.WorkShift;
import vn.clinic.repository.AppointmentRepository;
import vn.clinic.repository.DoctorScheduleRepository;
import vn.clinic.repository.MedicalServiceRepository;
import vn.clinic.repository.PatientProfileRepository;
import vn.clinic.repository.QueueTicketRepository;
import vn.clinic.repository.StaffAccountRepository;
import vn.clinic.store.Leaderboard;
import vn.clinic.store.SlotLockStore;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
public class AppointmentServiceImpl implements AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final NotificationService notificationService;
    private final SlotLockStore slotLockStore;
    private final Leaderboard leaderboard;
    private final StaffAccountRepository staffAccountRepository;
    private final DoctorScheduleRepository doctorScheduleRepository;
    private final MedicalServiceRepository medicalServiceRepository;

    @Autowired(required = false)
    private QueueTicketRepository queueTicketRepository;

    static final Duration SLOT_HOLD_TTL = Duration.ofMinutes(10);
    private static final int SLOT_MINUTES = 15;
    private static final Pattern TIME_RANGE = Pattern.compile("(\\d{1,2}):(\\d{2})\\s*-\\s*(\\d{1,2}):(\\d{2})");
    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");

    public AppointmentServiceImpl(
            AppointmentRepository appointmentRepository,
            PatientProfileRepository patientProfileRepository,
            NotificationService notificationService,
            SlotLockStore slotLockStore,
            Leaderboard leaderboard) {
        this(appointmentRepository, patientProfileRepository, notificationService, slotLockStore, leaderboard,
                null, null, null);
    }

    @Autowired
    public AppointmentServiceImpl(
            AppointmentRepository appointmentRepository,
            PatientProfileRepository patientProfileRepository,
            NotificationService notificationService,
            SlotLockStore slotLockStore,
            Leaderboard leaderboard,
            StaffAccountRepository staffAccountRepository,
            DoctorScheduleRepository doctorScheduleRepository,
            MedicalServiceRepository medicalServiceRepository) {
        this.appointmentRepository = appointmentRepository;
        this.patientProfileRepository = patientProfileRepository;
        this.notificationService = notificationService;
        this.slotLockStore = slotLockStore;
        this.leaderboard = leaderboard;
        this.staffAccountRepository = staffAccountRepository;
        this.doctorScheduleRepository = doctorScheduleRepository;
        this.medicalServiceRepository = medicalServiceRepository;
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
        requireBookableSlot(request.getDoctorId(), request.getAppointmentDate(), request.getTimeSlot());

        // Kiểm tra xung đột lịch làm việc và chống đặt trùng / chồng lấn khung giờ (1 bệnh nhân / 1 bác sĩ / 1 phòng)
        if (isSlotOccupied(request.getDoctorId(), request.getAppointmentDate(), request.getTimeSlot(), null)) {
            throw new BusinessRuleException(
                    String.format("Bác sĩ đã có lịch hẹn (hoặc phòng khám đã kín) trong khung giờ %s ngày %s. Vui lòng chọn khung giờ khác.",
                            request.getTimeSlot(), request.getAppointmentDate())
            );
        }

        // Khung giờ đang được người khác giữ chỗ (khóa Redis 10 phút) thì không cho đặt
        String owner = lockOwnerOf(request);
        Optional<String> holder = slotLockStore.currentOwner(
                request.getDoctorId(), request.getAppointmentDate(), request.getTimeSlot());
        if (vn.clinic.security.AccessChecks.isPatientCaller()
                && (holder.isEmpty() || !holder.get().equals(vn.clinic.security.AccessChecks.currentUserId()))) {
            throw new BusinessRuleException("Bạn cần giữ chỗ khung giờ này trước khi xác nhận đặt lịch.");
        }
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

        // Chặn bệnh nhân đang có lượt khám diễn ra trong ngày hoặc đặt 2 bác sĩ chồng lấn giờ khám
        validatePatientEligibility(patientId, request.getPhone(), request.getAppointmentDate(), request.getTimeSlot(), null);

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
        adjustScheduleBookedCount(saved.getDoctorId(), saved.getAppointmentDate(), saved.getTimeSlot(), +1);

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
        requireBookableSlot(apt.getDoctorId(), request.getNewAppointmentDate(), request.getNewTimeSlot());

        // Kiểm tra xung đột khung giờ mới (chống trùng & chồng lấn)
        if (isSlotOccupied(apt.getDoctorId(), request.getNewAppointmentDate(), request.getNewTimeSlot(), apt.getId())) {
            throw new BusinessRuleException(
                    String.format("Khung giờ %s ngày %s của bác sĩ đã có bệnh nhân khác đặt hẹn. Vui lòng chọn giờ khác.",
                            request.getNewTimeSlot(), request.getNewAppointmentDate())
            );
        }
        validatePatientEligibility(apt.getPatientId(), apt.getPhone(), request.getNewAppointmentDate(), request.getNewTimeSlot(), apt.getId());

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
        adjustScheduleBookedCount(updated.getDoctorId(), oldDate, oldSlot, -1);
        adjustScheduleBookedCount(updated.getDoctorId(), updated.getAppointmentDate(), updated.getTimeSlot(), +1);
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
        adjustScheduleBookedCount(updated.getDoctorId(), updated.getAppointmentDate(), updated.getTimeSlot(), -1);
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
        requireBookableSlot(request.getDoctorId(), request.getAppointmentDate(), request.getTimeSlot());
        if (isSlotOccupied(request.getDoctorId(), request.getAppointmentDate(), request.getTimeSlot(), null)) {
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

    @Override
    public List<BookingDoctorDto> getBookingDoctors() {
        if (staffAccountRepository == null) {
            return List.of();
        }
        List<DoctorSchedule> allSchedules = doctorScheduleRepository != null
                ? doctorScheduleRepository.findAll() : List.of();
        List<MedicalService> allServices = medicalServiceRepository != null
                ? medicalServiceRepository.findAll() : List.of();

        return staffAccountRepository.findByRole(UserRole.DOCTOR).stream()
                .filter(s -> s.getStatus() == AccountStatus.ACTIVE)
                .filter(s -> !isParaclinicalDoctor(s))
                .sorted(Comparator.comparing(StaffAccount::getId, Comparator.nullsLast(String::compareTo)))
                .map(doc -> {
                    String roomName = allSchedules.stream()
                            .filter(sc -> doc.getId().equals(sc.getDoctorId()) && sc.getRoomName() != null && !sc.getRoomName().isBlank())
                            .map(DoctorSchedule::getRoomName)
                            .findFirst()
                            .orElse(defaultRoomForDepartment(doc.getDepartment()));
                    MedicalService matchedSvc = matchConsultService(doc.getDepartment(), allServices);
                    return BookingDoctorDto.builder()
                            .id(doc.getId())
                            .fullName(doc.getFullName())
                            .title(doc.getTitle())
                            .department(doc.getDepartment())
                            .roomName(roomName)
                            .basePrice(matchedSvc != null && matchedSvc.getPrice() != null
                                    ? matchedSvc.getPrice() : BigDecimal.valueOf(150000))
                            .serviceCode(matchedSvc != null ? matchedSvc.getServiceCode() : "KB-NOITQ")
                            .build();
                })
                .toList();
    }

    @Override
    public List<TimeSlotAvailabilityDto> getAvailableSlots(String doctorId, String date, String currentOwner) {
        List<String[]> rawSlots = buildStandard15MinSlots();
        String normalizedDate = date != null ? date.trim() : LocalDate.now().toString();
        List<DoctorSchedule> scheduledShifts = List.of();
        if (doctorScheduleRepository != null) {
            try {
                LocalDate parsedDate = LocalDate.parse(normalizedDate);
                scheduledShifts = doctorScheduleRepository.findByDoctorAndDate(doctorId, parsedDate).stream()
                        .filter(schedule -> schedule.getStatus() == vn.clinic.model.ScheduleStatus.CONFIRMED)
                        .toList();
            } catch (Exception e) {
                return List.of();
            }
            if (scheduledShifts.isEmpty()) return List.of();
        }
        String roomName = resolveRoomForDoctorDate(doctorId, normalizedDate);

        // Lấy toàn bộ lịch hẹn chưa hủy trong ngày để kiểm tra trùng bác sĩ HOẶC trùng phòng
        List<Appointment> activeDayAppointments = appointmentRepository.search(normalizedDate, null, null, null, null).stream()
                .filter(a -> a.getStatus() != AppointmentStatus.CANCELLED)
                .toList();

        // Tìm tất cả doctorId cùng phòng trong ngày (nếu có lịch trực)
        List<String> sameRoomDoctorIds = resolveDoctorIdsSharingRoom(doctorId, roomName, normalizedDate);

        List<TimeSlotAvailabilityDto> result = new ArrayList<>(rawSlots.size());
        int idx = 1;
        for (String[] slotDef : rawSlots) {
            String time = slotDef[0];
            String period = slotDef[1];
            if (!scheduledShifts.isEmpty() && scheduledShifts.stream().noneMatch(schedule ->
                    ("SÁNG".equals(period) && schedule.getShift() == WorkShift.MORNING)
                            || ("CHIỀU".equals(period) && schedule.getShift() == WorkShift.AFTERNOON)
                            || ("TỐI".equals(period) && schedule.getShift() == WorkShift.EVENING))) {
                continue;
            }
            boolean booked = activeDayAppointments.stream().anyMatch(a ->
                    (doctorId.equals(a.getDoctorId()) || sameRoomDoctorIds.contains(a.getDoctorId()))
                            && slotsOverlap(a.getTimeSlot(), time));

            Optional<String> holder = slotLockStore.currentOwner(doctorId, normalizedDate, time);
            boolean lockedByOther = holder.isPresent()
                    && (currentOwner == null || currentOwner.isBlank() || !holder.get().equals(currentOwner));

            String status;
            int availableSeats;
            if (booked) {
                status = "BOOKED";
                availableSeats = 0;
            } else if (lockedByOther) {
                status = "LOCKED";
                availableSeats = 0;
            } else {
                status = "AVAILABLE";
                availableSeats = 1;
            }

            result.add(TimeSlotAvailabilityDto.builder()
                    .id(String.format("SLOT-%02d", idx++))
                    .time(time)
                    .period(period)
                    .roomName(roomName)
                    .maxSeats(1)
                    .availableSeats(availableSeats)
                    .status(status)
                    .lockedBy(holder.orElse(null))
                    .build());
        }
        return result;
    }

    @Override
    public NearestSlotSuggestionDto findNearestAvailable(String department, String date) {
        String targetDate = (date != null && !date.isBlank()) ? date.trim() : LocalDate.now().toString();
        boolean isToday = targetDate.equals(LocalDate.now().toString());
        LocalTime nowCutoff = LocalTime.now().minusMinutes(5);
        String deptFilter = department != null ? department.trim().toLowerCase() : "";

        List<BookingDoctorDto> doctors = getBookingDoctors().stream()
                .filter(d -> deptFilter.isEmpty()
                        || (d.getDepartment() != null && d.getDepartment().toLowerCase().contains(deptFilter)))
                .toList();
        if (doctors.isEmpty()) {
            return null;
        }

        List<Appointment> dayApts = appointmentRepository.search(targetDate, null, null, null, null);
        NearestSlotSuggestionDto best = null;
        LocalTime bestTime = null;
        long bestLoad = Long.MAX_VALUE;

        for (BookingDoctorDto doc : doctors) {
            List<TimeSlotAvailabilityDto> slots = getAvailableSlots(doc.getId(), targetDate, null);
            TimeSlotAvailabilityDto earliest = null;
            LocalTime earliestTime = null;
            for (TimeSlotAvailabilityDto s : slots) {
                if (!"AVAILABLE".equals(s.getStatus())) continue;
                LocalTime start = parseSlotStart(s.getTime());
                if (start == null) continue;
                if (isToday && start.isBefore(nowCutoff)) continue;
                earliest = s;
                earliestTime = start;
                break;
            }
            if (earliest == null) continue;

            long docLoad = dayApts.stream()
                    .filter(a -> doc.getId().equals(a.getDoctorId()) && a.getStatus() != AppointmentStatus.CANCELLED)
                    .count();

            boolean isBetter = best == null
                    || earliestTime.isBefore(bestTime)
                    || (earliestTime.equals(bestTime) && docLoad < bestLoad);
            if (isBetter) {
                bestTime = earliestTime;
                bestLoad = docLoad;
                best = NearestSlotSuggestionDto.builder()
                        .doctorId(doc.getId())
                        .doctorName(doc.getFullName())
                        .doctorTitle(doc.getTitle())
                        .department(doc.getDepartment())
                        .roomName(earliest.getRoomName() != null ? earliest.getRoomName() : doc.getRoomName())
                        .appointmentDate(targetDate)
                        .timeSlot(earliest.getTime())
                        .startTime(earliestTime.format(DateTimeFormatter.ofPattern("HH:mm")))
                        .build();
            }
        }
        return best;
    }

    /**
     * Khung giờ phải là 1 ô 15 phút chuẩn (vd "14:00 - 14:15") thuộc ca trực CONFIRMED của bác sĩ trong ngày.
     * Trước đây chỉ giao diện ràng buộc điều này; gọi API trực tiếp có thể đặt "03:00" hoặc ngoài ca trực.
     */
    private void requireBookableSlot(String doctorId, String date, String timeSlot) {
        if (doctorId == null || date == null || timeSlot == null || timeSlot.isBlank()) {
            throw new BusinessRuleException("Thiếu bác sĩ, ngày khám hoặc khung giờ khám.");
        }
        String normalized = timeSlot.trim();
        boolean standard = buildStandard15MinSlots().stream().anyMatch(sl -> sl[0].equals(normalized));
        if (!standard) {
            throw new BusinessRuleException(String.format(
                    "Khung giờ \"%s\" không hợp lệ. Mỗi lượt khám là 1 khung 15 phút chuẩn, ví dụ \"08:00 - 08:15\".", normalized));
        }
        if (doctorScheduleRepository == null) return;
        boolean inShift = getAvailableSlots(doctorId, date.trim(), null).stream()
                .anyMatch(sl -> normalized.equals(sl.getTime()));
        if (!inShift) {
            throw new BusinessRuleException(String.format(
                    "Bác sĩ không có ca trực khung giờ %s ngày %s. Vui lòng chọn khung giờ trong ca trực của bác sĩ.", normalized, date));
        }
    }

    private static LocalTime parseSlotStart(String timeSlot) {
        if (timeSlot == null || !timeSlot.contains("-")) return null;
        try {
            return LocalTime.parse(timeSlot.split("-")[0].trim(), DateTimeFormatter.ofPattern("HH:mm"));
        } catch (Exception e) {
            return null;
        }
    }

    /** Chặn bệnh nhân đang có lượt khám diễn ra trong ngày hoặc đã có lịch hẹn chồng lấn khung giờ với bác sĩ khác. */
    private void validatePatientEligibility(String patientId, String phone, String date, String timeSlot, String excludeAppointmentId) {
        String normalizedPhone = phone != null ? phone.trim() : null;
        if (queueTicketRepository != null && patientId != null && date != null && date.equals(LocalDate.now().toString())) {
            for (QueueTicket ticket : queueTicketRepository.findByPatientId(patientId)) {
                if (ticket.getCheckinTime() == null || !ticket.getCheckinTime().startsWith(date)) continue;
                QueueStatus st = ticket.getStatus();
                if (st == QueueStatus.WAITING || st == QueueStatus.IN_PROGRESS
                        || st == QueueStatus.WAITING_RESULTS || st == QueueStatus.RESULTS_READY) {
                    throw new BusinessRuleException(String.format(
                            "Bạn đang có lượt khám đang diễn ra hôm nay (số %s tại %s). Vui lòng hoàn tất lượt khám hiện tại trước khi đặt lịch mới.",
                            ticket.getTicketNumber(), ticket.getRoomName()));
                }
            }
        }

        List<Appointment> dayApts = appointmentRepository.search(date, null, null, null, null);
        for (Appointment existing : dayApts) {
            if (existing.getStatus() == AppointmentStatus.CANCELLED) continue;
            if (excludeAppointmentId != null && excludeAppointmentId.equals(existing.getId())) continue;
            boolean samePatient = (patientId != null && patientId.equals(existing.getPatientId()))
                    || (normalizedPhone != null && !normalizedPhone.isBlank() && normalizedPhone.equals(existing.getPhone()));
            if (samePatient && slotsOverlap(existing.getTimeSlot(), timeSlot)) {
                throw new BusinessRuleException(String.format(
                        "Bạn đã có lịch hẹn trong khung giờ %s ngày %s (%s - %s). Không thể đặt trùng 2 bác sĩ cùng một thời điểm.",
                        existing.getTimeSlot(), date, existing.getDepartment(), existing.getDoctorName()));
            }
        }
    }

    /** Kiểm tra khung giờ đã bị đặt (trùng hoặc chồng lấn) theo bác sĩ hoặc cùng phòng khám. */
    private boolean isSlotOccupied(String doctorId, String date, String timeSlot, String excludeAppointmentId) {
        if (excludeAppointmentId == null
                && appointmentRepository.existsByDoctorIdAndAppointmentDateAndTimeSlotAndStatusNot(
                        doctorId, date, timeSlot, AppointmentStatus.CANCELLED)) {
            return true;
        }
        String roomName = resolveRoomForDoctorDate(doctorId, date);
        List<String> sameRoomDoctors = resolveDoctorIdsSharingRoom(doctorId, roomName, date);
        List<Appointment> dayApts = appointmentRepository.search(date, null, null, null, null);
        for (Appointment existing : dayApts) {
            if (existing.getStatus() == AppointmentStatus.CANCELLED) continue;
            if (excludeAppointmentId != null && excludeAppointmentId.equals(existing.getId())) continue;
            boolean sameDoctorOrRoom = doctorId.equals(existing.getDoctorId())
                    || sameRoomDoctors.contains(existing.getDoctorId());
            if (sameDoctorOrRoom && slotsOverlap(existing.getTimeSlot(), timeSlot)) {
                return true;
            }
        }
        return false;
    }

    private void adjustScheduleBookedCount(String doctorId, String dateStr, String timeSlot, int delta) {
        if (doctorScheduleRepository == null || doctorId == null || dateStr == null) return;
        try {
            LocalDate date = LocalDate.parse(dateStr);
            WorkShift shift = shiftOf(timeSlot);
            doctorScheduleRepository.findByDoctorDateAndShift(doctorId, date, shift).ifPresent(sc -> {
                sc.setBookedPatients(Math.max(0, sc.getBookedPatients() + delta));
                sc.setUpdatedAt(LocalDateTime.now());
                doctorScheduleRepository.save(sc);
            });
        } catch (Exception e) {
            log.debug("Skip updating schedule bookedPatients for doctor={} date={}: {}", doctorId, dateStr, e.getMessage());
        }
    }

    private static List<String[]> buildStandard15MinSlots() {
        List<String[]> slots = new ArrayList<>();
        addRangeSlots(slots, LocalTime.of(8, 0), LocalTime.of(11, 30), "SÁNG");
        addRangeSlots(slots, LocalTime.of(13, 30), LocalTime.of(17, 0), "CHIỀU");
        addRangeSlots(slots, LocalTime.of(17, 30), LocalTime.of(20, 30), "TỐI");
        return slots;
    }

    private static void addRangeSlots(List<String[]> out, LocalTime start, LocalTime end, String period) {
        LocalTime cur = start;
        while (!cur.plusMinutes(SLOT_MINUTES).isAfter(end)) {
            LocalTime next = cur.plusMinutes(SLOT_MINUTES);
            out.add(new String[]{cur.format(HHMM) + " - " + next.format(HHMM), period});
            cur = next;
        }
    }

    private static boolean slotsOverlap(String slotA, String slotB) {
        if (slotA == null || slotB == null) return false;
        if (slotA.trim().equalsIgnoreCase(slotB.trim())) return true;
        int[] a = parseRangeMinutes(slotA);
        int[] b = parseRangeMinutes(slotB);
        if (a == null || b == null) return false;
        return a[0] < b[1] && b[0] < a[1];
    }

    private static int[] parseRangeMinutes(String slot) {
        Matcher m = TIME_RANGE.matcher(slot);
        if (!m.find()) return null;
        int s = Integer.parseInt(m.group(1)) * 60 + Integer.parseInt(m.group(2));
        int e = Integer.parseInt(m.group(3)) * 60 + Integer.parseInt(m.group(4));
        return e > s ? new int[]{s, e} : null;
    }

    private static WorkShift shiftOf(String timeSlot) {
        int[] r = timeSlot != null ? parseRangeMinutes(timeSlot) : null;
        if (r == null) return WorkShift.MORNING;
        if (r[0] < 12 * 60) return WorkShift.MORNING;
        if (r[0] < 17 * 60 + 30) return WorkShift.AFTERNOON;
        return WorkShift.EVENING;
    }

    private String resolveRoomForDoctorDate(String doctorId, String dateStr) {
        if (doctorScheduleRepository != null && doctorId != null) {
            try {
                LocalDate date = LocalDate.parse(dateStr);
                List<DoctorSchedule> daySchedules = doctorScheduleRepository.findByDoctorAndDate(doctorId, date);
                if (!daySchedules.isEmpty() && daySchedules.get(0).getRoomName() != null) {
                    return daySchedules.get(0).getRoomName();
                }
            } catch (Exception ignored) {
            }
            List<DoctorSchedule> any = doctorScheduleRepository.findByDoctorId(doctorId);
            if (!any.isEmpty() && any.get(0).getRoomName() != null) {
                return any.get(0).getRoomName();
            }
        }
        if (staffAccountRepository != null && doctorId != null) {
            return staffAccountRepository.findById(doctorId)
                    .map(s -> defaultRoomForDepartment(s.getDepartment()))
                    .orElse("Phòng Khám Nội 101");
        }
        return "Phòng Khám Nội 101";
    }

    private List<String> resolveDoctorIdsSharingRoom(String doctorId, String roomName, String dateStr) {
        if (doctorScheduleRepository == null || roomName == null || roomName.isBlank()) {
            return List.of();
        }
        try {
            LocalDate date = LocalDate.parse(dateStr);
            return doctorScheduleRepository.findByDate(date).stream()
                    .filter(sc -> roomName.equalsIgnoreCase(sc.getRoomName()) && sc.getDoctorId() != null
                            && !sc.getDoctorId().equals(doctorId))
                    .map(DoctorSchedule::getDoctorId)
                    .distinct()
                    .toList();
        } catch (Exception e) {
            return List.of();
        }
    }

    private static boolean isParaclinicalDoctor(StaffAccount s) {
        String dept = s.getDepartment() != null ? s.getDepartment().toLowerCase() : "";
        String user = s.getUsername() != null ? s.getUsername().toLowerCase() : "";
        return dept.contains("cận lâm sàng") || user.equals("bs_cls");
    }

    private static String defaultRoomForDepartment(String department) {
        if (department == null) return "Phòng Khám Nội 101";
        String d = department.toLowerCase();
        if (d.contains("tim")) return "Phòng Khám Nội 101";
        if (d.contains("nội")) return "Phòng Khám Nội 102";
        if (d.contains("tiêu")) return "Phòng Khám Tiêu Hóa 202";
        if (d.contains("tai mũi họng")) return "Phòng Tai Mũi Họng 104";
        return "Phòng Khám Nội 101";
    }

    private static MedicalService matchConsultService(String department, List<MedicalService> services) {
        if (services == null || services.isEmpty()) return null;
        String d = department != null ? department.toLowerCase() : "";
        String key = d.contains("tim") ? "tim" : d.contains("tiêu") ? "tiêu" : d.contains("tai") ? "tai" : "nội";
        return services.stream()
                .filter(MedicalService::isActive)
                .filter(s -> s.getServiceName() != null && s.getServiceName().toLowerCase().contains("khám")
                        && s.getServiceName().toLowerCase().contains(key))
                .findFirst()
                .orElseGet(() -> services.stream()
                        .filter(s -> s.isActive() && s.getServiceName() != null && s.getServiceName().toLowerCase().contains("khám"))
                        .findFirst().orElse(null));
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
