package vn.clinic.service;

import vn.clinic.audit.Audited;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import vn.clinic.dto.CheckinReceptionRequest;
import vn.clinic.dto.PrintTicketDto;
import vn.clinic.dto.QueueSummaryDto;
import vn.clinic.dto.QueueTicketDto;
import vn.clinic.dto.SendNotificationRequest;
import vn.clinic.exception.BusinessRuleException;
import vn.clinic.exception.ResourceNotFoundException;
import vn.clinic.model.*;
import vn.clinic.repository.AppointmentRepository;
import vn.clinic.repository.PatientProfileRepository;
import vn.clinic.repository.QueueTicketRepository;
import vn.clinic.store.TicketCounter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Slf4j
@Service
public class QueueServiceImpl implements QueueService {

    private final QueueTicketRepository queueTicketRepository;
    private final AppointmentRepository appointmentRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final NotificationService notificationService;
    private final TicketCounter ticketCounter;

    public QueueServiceImpl(
            QueueTicketRepository queueTicketRepository,
            AppointmentRepository appointmentRepository,
            PatientProfileRepository patientProfileRepository,
            NotificationService notificationService,
            TicketCounter ticketCounter) {
        this.queueTicketRepository = queueTicketRepository;
        this.appointmentRepository = appointmentRepository;
        this.patientProfileRepository = patientProfileRepository;
        this.notificationService = notificationService;
        this.ticketCounter = ticketCounter;
    }

    @Audited(entity = "QUEUE", action = "CHECKIN", summary = "Tiếp đón và cấp số thứ tự")
    @Override
    public QueueTicketDto checkinAndIssueTicket(CheckinReceptionRequest request) {
        String patientId = request.getPatientId();
        String patientCode = request.getPatientCode();
        String patientName = request.getPatientName().trim();
        String phone = request.getPhone().trim();
        String room = request.getRoomName().trim();
        String doctorId = request.getDoctorId();
        String doctorName = request.getDoctorName();
        String gender = request.getGender();
        Integer yearOfBirth = request.getYearOfBirth();

        // Xử lý khi có lịch hẹn trước
        if (request.getAppointmentId() != null && !request.getAppointmentId().isBlank()) {
            Appointment appointment = appointmentRepository.findById(request.getAppointmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch hẹn ID: " + request.getAppointmentId()));

            if (appointment.getStatus() == AppointmentStatus.CANCELLED) {
                throw new BusinessRuleException("Lịch hẹn này đã bị hủy, không thể tiếp nhận khám.");
            }
            if (appointment.getStatus() == AppointmentStatus.CHECKED_IN) {
                throw new BusinessRuleException("Lịch hẹn này đã được tiếp nhận, không cấp thêm số thứ tự.");
            }
            String today = java.time.LocalDate.now().toString();
            if (appointment.getAppointmentDate() != null && !appointment.getAppointmentDate().startsWith(today)) {
                throw new BusinessRuleException("Chỉ tiếp nhận lịch hẹn của ngày hôm nay (lịch hẹn ngày "
                        + appointment.getAppointmentDate() + ").");
            }

            appointment.setStatus(AppointmentStatus.CHECKED_IN);
            appointmentRepository.save(appointment);
            log.info("Appointment {} checked-in successfully", appointment.getAppointmentCode());

            if (patientId == null || patientId.isBlank()) patientId = appointment.getPatientId();
            if (patientCode == null || patientCode.isBlank()) patientCode = appointment.getPatientCode();
            if (patientName.isBlank()) patientName = appointment.getPatientName();
            if (phone.isBlank()) phone = appointment.getPhone();

            // Lượt khám có hẹn: bác sĩ lấy theo lịch hẹn, phòng lấy theo ca trực hôm nay của bác sĩ đó
            // (trước đây giao diện luôn gửi "Phòng Khám Nội 101" nên phiếu của bác sĩ phòng khác bị xếp nhầm hàng đợi)
            if (appointment.getDoctorId() != null && !appointment.getDoctorId().isBlank()) {
                doctorId = appointment.getDoctorId();
                doctorName = appointment.getDoctorName();
                String scheduledRoom = roomOnDutyToday(doctorId);
                if (scheduledRoom != null) room = scheduledRoom;
            }
            // Giới tính / năm sinh lấy từ hồ sơ bệnh nhân thay vì giá trị mặc định của quầy
            if (patientId != null && !patientId.isBlank()) {
                var profile = patientProfileRepository.findById(patientId);
                if (profile.isPresent()) {
                    if (profile.get().getGender() != null && !profile.get().getGender().isBlank()) gender = profile.get().getGender();
                    Integer y = yearOf(profile.get().getDateOfBirth());
                    if (y != null) yearOfBirth = y;
                }
            }
        }

        // Tự động tìm kiếm mã hồ sơ bệnh nhân nếu chưa có
        if ((patientId == null || patientId.isBlank()) && !phone.isBlank()) {
            var existingProfile = patientProfileRepository.findByPhone(phone);
            if (existingProfile.isPresent()) {
                patientId = existingProfile.get().getId();
                patientCode = existingProfile.get().getPatientCode();
            }
        }

        // Sinh mã số thứ tự theo buồng khám (A-xxx, B-xxx, C-xxx)
        String prefix = room.contains("Tai Mũi Họng") ? "B" : room.contains("Tiêu Hóa") ? "C" : "A";
        // Redis INCR counter:ticket:{prefix}:{ngày} – nguyên tử, không cấp trùng số khi nhiều quầy cùng tiếp đón.
        // Số thứ tự đánh lại mỗi ngày, bắt đầu từ 010; nếu hôm nay đã có phiếu (ví dụ Redis bị xóa)
        // thì khởi tạo từ số lớn nhất đã cấp trong ngày để không trùng.
        String today = LocalDate.now().toString();
        long sequence = ticketCounter.next(prefix, today, () -> maxSequenceToday(prefix, today));
        long roomCount = sequence - 10;
        String ticketNumber = String.format("%s-%03d", prefix, sequence);

        String nowIso = LocalDateTime.now().format(DateTimeFormatter.ISO_DATE_TIME);
        String estimatedTime = LocalTime.now().plusMinutes(25).format(DateTimeFormatter.ofPattern("HH:mm"));

        QueueTicket ticket = QueueTicket.builder()
                .id("q-" + System.currentTimeMillis())
                .ticketNumber(ticketNumber)
                .patientId(patientId != null ? patientId : "pat-" + System.currentTimeMillis())
                .patientCode(patientCode != null ? patientCode : "BN-2026-" + (roomCount + 890))
                .patientName(patientName)
                .gender(gender != null ? vn.clinic.model.GenderCodes.normalize(gender) : "KHAC")
                .yearOfBirth(yearOfBirth != null ? yearOfBirth : 1990)
                .phone(phone)
                .status(QueueStatus.WAITING) // Khởi tạo ở trạng thái WAITING
                .priority(request.getPriority() != null ? request.getPriority() : PriorityLevel.NORMAL)
                .roomName(room)
                .doctorId(doctorId)
                .doctorName(doctorName)
                .estimatedTime(estimatedTime)
                .checkinTime(nowIso)
                .notes(request.getNotes())
                .appointmentId(request.getAppointmentId())
                .build();

        QueueTicket saved = queueTicketRepository.save(ticket);
        log.info("Issued queue ticket: number={}, room={}, patient={}, priority={}",
                saved.getTicketNumber(), saved.getRoomName(), saved.getPatientName(), saved.getPriority());

        // Bắn thông báo đẩy số thứ tự khám cho bệnh nhân
        try {
            notificationService.sendNotification(SendNotificationRequest.builder()
                    .userId(saved.getPatientId())
                    .title("Cấp số thứ tự khám thành công")
                    .content(String.format("Bạn đã nhận số thứ tự %s tại %s. Giờ dự kiến vào khám: %s.",
                            saved.getTicketNumber(), saved.getRoomName(), saved.getEstimatedTime()))
                    .type(NotificationType.QUEUE)
                    .referenceId(saved.getId())
                    .build());
        } catch (Exception e) {
            log.warn("Could not dispatch queue notification: {}", e.getMessage());
        }

        QueueTicketDto dto = QueueTicketDto.fromEntity(saved);
        broadcastQueueChange("ISSUE", dto);
        return dto;
    }

    @Override
    public List<QueueTicketDto> getQueue(String roomName, QueueStatus status, PriorityLevel priority, String date) {
        return queueTicketRepository.search(roomName, status, priority, date).stream()
                .map(QueueTicketDto::fromEntity)
                .toList();
    }

    @Override
    public QueueSummaryDto getQueueSummary() {
        List<QueueTicket> all = queueTicketRepository.findAll();
        int waiting = (int) all.stream().filter(t -> t.getStatus() == QueueStatus.WAITING).count();
        int inProgress = (int) all.stream().filter(t -> t.getStatus() == QueueStatus.IN_PROGRESS).count();
        int completed = (int) all.stream().filter(t -> t.getStatus() == QueueStatus.COMPLETED).count();

        return QueueSummaryDto.builder()
                .totalTickets(all.size())
                .waitingCount(waiting)
                .inProgressCount(inProgress)
                .completedCount(completed)
                .build();
    }

    private QueueEventBroadcaster broadcaster;
    private vn.clinic.repository.DoctorScheduleRepository doctorScheduleRepository;

    @Autowired(required = false)
    public void setDoctorScheduleRepository(vn.clinic.repository.DoctorScheduleRepository doctorScheduleRepository) {
        this.doctorScheduleRepository = doctorScheduleRepository;
    }

    /** Phòng của ca trực CONFIRMED hôm nay gần giờ hiện tại nhất (sáng / chiều / tối); null nếu không có lịch trực. */
    private String roomOnDutyToday(String doctorId) {
        if (doctorScheduleRepository == null || doctorId == null) return null;
        try {
            var shifts = doctorScheduleRepository.findByDoctorAndDate(doctorId, LocalDate.now()).stream()
                    .filter(s -> s.getStatus() == vn.clinic.model.ScheduleStatus.CONFIRMED && s.getRoomName() != null)
                    .toList();
            if (shifts.isEmpty()) return null;
            int h = LocalTime.now().getHour();
            vn.clinic.model.WorkShift current = h < 12 ? vn.clinic.model.WorkShift.MORNING
                    : (h < 17 ? vn.clinic.model.WorkShift.AFTERNOON : vn.clinic.model.WorkShift.EVENING);
            return shifts.stream().filter(s -> s.getShift() == current).findFirst()
                    .orElse(shifts.get(0)).getRoomName();
        } catch (Exception e) {
            log.debug("Không xác định được phòng trực của bác sĩ {}: {}", doctorId, e.getMessage());
            return null;
        }
    }

    private static Integer yearOf(String isoDate) {
        if (isoDate == null || isoDate.length() < 4) return null;
        try {
            return Integer.parseInt(isoDate.substring(0, 4));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    @Autowired(required = false)
    public void setBroadcaster(QueueEventBroadcaster broadcaster) {
        this.broadcaster = broadcaster;
    }

    private void broadcastQueueChange(String action, QueueTicketDto dto) {
        if (broadcaster != null) {
            broadcaster.broadcast(action, dto);
        }
    }

    @Audited(entity = "QUEUE", action = "PROMOTE", id = "ticketId", summary = "Điều phối ưu tiên lên đầu hàng")
    @Override
    public QueueTicketDto promoteToTop(String ticketId) {
        QueueTicket ticket = findOrThrow(ticketId);
        if (ticket.getStatus() != QueueStatus.WAITING) {
            throw new BusinessRuleException("Chỉ có thể điều phối ưu tiên cho vé đang ở trạng thái Chờ khám (WAITING).");
        }

        boolean success = queueTicketRepository.promoteToTop(ticketId);
        if (!success) {
            throw new BusinessRuleException("Không thể điều phối ưu tiên vé khám ID: " + ticketId);
        }

        QueueTicket updated = findOrThrow(ticketId);
        log.info("Promoted ticket {} to front of queue with EMERGENCY priority", updated.getTicketNumber());
        QueueTicketDto dto = QueueTicketDto.fromEntity(updated);
        broadcastQueueChange("PROMOTE", dto);
        return dto;
    }

    @Audited(entity = "QUEUE", action = "CALL_NEXT", summary = "Gọi bệnh nhân kế tiếp")
    @Override
    public QueueTicketDto callNextPatient(String roomName, String doctorId) {
        // Nguyên tử tại tầng CSDL (MongoDB findAndModify): tránh 2 bác sĩ / 2 instance gọi trùng 1 vé
        QueueTicket saved = queueTicketRepository.atomicClaimNextWaiting(roomName, doctorId)
                .orElseThrow(() -> new ResourceNotFoundException("Không còn bệnh nhân nào đang chờ khám tại " + (roomName != null ? roomName : "phòng khám")));
        log.info("Called next patient: ticket={}, room={}, doctor={}", saved.getTicketNumber(), saved.getRoomName(), saved.getDoctorName());

        // Gửi thông báo loa gọi số vào phòng khám
        try {
            notificationService.sendNotification(SendNotificationRequest.builder()
                    .userId(saved.getPatientId())
                    .title("Mời vào phòng khám!")
                    .content(String.format("Mời bệnh nhân có số thứ tự %s vào %s để khám bệnh.",
                            saved.getTicketNumber(), saved.getRoomName()))
                    .type(NotificationType.QUEUE)
                    .referenceId(saved.getId())
                    .build());
        } catch (Exception e) {
            log.warn("Could not dispatch call notification: {}", e.getMessage());
        }

        QueueTicketDto dto = QueueTicketDto.fromEntity(saved);
        broadcastQueueChange("ISSUE", dto);
        return dto;
    }

    @Audited(entity = "QUEUE", action = "UPDATE_STATUS", id = "ticketId", summary = "Cập nhật trạng thái lượt khám")
    @Override
    public QueueTicketDto updateTicketStatus(String ticketId, QueueStatus newStatus) {
        QueueTicket ticket = findOrThrow(ticketId);

        // Trạng thái lượt khám tuân theo đúng tiến trình WAITING -> IN_PROGRESS -> COMPLETED
        QueueStatus current = ticket.getStatus();
        if (current == QueueStatus.COMPLETED && newStatus != QueueStatus.COMPLETED) {
            throw new BusinessRuleException("Lượt khám đã hoàn tất (COMPLETED), không thể đảo ngược trạng thái.");
        }

        ticket.setStatus(newStatus);
        QueueTicket updated = queueTicketRepository.save(ticket);
        log.info("Updated ticket {} status from {} -> {}", updated.getTicketNumber(), current, newStatus);

        // Thông báo tương ứng từng trạng thái lượt khám
        if (newStatus == QueueStatus.COMPLETED) {
            try {
                notificationService.sendNotification(SendNotificationRequest.builder()
                        .userId(updated.getPatientId())
                        .title("Lượt khám đã hoàn tất")
                        .content(String.format("Lượt khám %s tại %s đã hoàn tất. Đơn thuốc & viện phí đã được chuyển tới quầy thu ngân. Vui lòng di chuyển ra quầy để thanh toán.",
                                updated.getTicketNumber(), updated.getRoomName()))
                        .type(NotificationType.QUEUE)
                        .referenceId(updated.getId())
                        .build());
            } catch (Exception e) {
                log.warn("Could not dispatch completed notification: {}", e.getMessage());
            }
        } else if (newStatus == QueueStatus.WAITING_RESULTS) {
            try {
                notificationService.sendNotification(SendNotificationRequest.builder()
                        .userId(updated.getPatientId())
                        .title("Chỉ định Cận lâm sàng")
                        .content(String.format("Bác sĩ đã chỉ định dịch vụ cận lâm sàng cho lượt khám %s. Vui lòng di chuyển đến các phòng chức năng để thực hiện.",
                                updated.getTicketNumber()))
                        .type(NotificationType.QUEUE)
                        .referenceId(updated.getId())
                        .build());
            } catch (Exception e) {
                log.warn("Could not dispatch waiting results notification: {}", e.getMessage());
            }
        } else if (newStatus == QueueStatus.RESULTS_READY) {
            try {
                notificationService.sendNotification(SendNotificationRequest.builder()
                        .userId(updated.getPatientId())
                        .title("Đã có kết quả Cận lâm sàng")
                        .content(String.format("Kết quả cận lâm sàng của lượt khám %s đã hoàn tất. Mời bạn quay lại %s để Bác sĩ đọc kết quả và kết luận.",
                                updated.getTicketNumber(), updated.getRoomName()))
                        .type(NotificationType.MEDICAL_RECORD)
                        .referenceId(updated.getId())
                        .build());
            } catch (Exception e) {
                log.warn("Could not dispatch results ready notification: {}", e.getMessage());
            }
        }

        return QueueTicketDto.fromEntity(updated);
    }

    @Override
    public PrintTicketDto getTicketPrintData(String ticketId) {
        QueueTicket ticket = findOrThrow(ticketId);
        return PrintTicketDto.builder()
                .clinicName("PHÒNG KHÁM ĐA KHOA QUỐC TẾ SMART CLINIC")
                .clinicAddress("123 Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh")
                .clinicHotline("1900 6868 - (028) 3822 5588")
                .ticketNumber(ticket.getTicketNumber())
                .roomName(ticket.getRoomName())
                .doctorName(ticket.getDoctorName() != null ? ticket.getDoctorName() : "Bác sĩ phụ trách")
                .patientName(ticket.getPatientName())
                .patientCode(ticket.getPatientCode())
                .checkinTime(ticket.getCheckinTime())
                .estimatedTime(ticket.getEstimatedTime())
                .priority(ticket.getPriority())
                .notes(ticket.getNotes())
                .build();
    }

    @Override
    public vn.clinic.dto.PatientQueueTrackingDto getPatientActiveQueue(String patientId) {
        List<QueueTicket> all = queueTicketRepository.findAll();

        // Tìm vé khám đang hoạt động (WAITING hoặc IN_PROGRESS), nếu không có lấy vé gần nhất
        QueueTicket targetTicket = all.stream()
                .filter(t -> patientId.equals(t.getPatientId()) || patientId.equalsIgnoreCase(t.getPatientCode()))
                .filter(t -> t.getStatus() == QueueStatus.WAITING || t.getStatus() == QueueStatus.IN_PROGRESS)
                .findFirst()
                .orElseGet(() -> all.stream()
                        .filter(t -> patientId.equals(t.getPatientId()) || patientId.equalsIgnoreCase(t.getPatientCode()))
                        .findFirst()
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lượt khám nào cho bệnh nhân: " + patientId)));

        return buildTrackingDto(targetTicket);
    }

    @Override
    public vn.clinic.dto.PatientQueueTrackingDto trackTicketByNumber(String ticketNumber) {
        QueueTicket ticket = queueTicketRepository.findByTicketNumber(ticketNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy số thứ tự: " + ticketNumber));

        return buildTrackingDto(ticket);
    }

    private vn.clinic.dto.PatientQueueTrackingDto buildTrackingDto(QueueTicket ticket) {
        List<QueueTicket> all = queueTicketRepository.findAll();

        // 1. Tìm số đang được khám trong cùng phòng khám (IN_PROGRESS)
        String currentCalling = all.stream()
                .filter(t -> t.getRoomName() != null && t.getRoomName().equalsIgnoreCase(ticket.getRoomName()))
                .filter(t -> t.getStatus() == QueueStatus.IN_PROGRESS)
                .map(QueueTicket::getTicketNumber)
                .findFirst()
                .orElse("--");

        // 2. Tính số người còn lại phía trước trong cùng phòng khám
        int ahead = 0;
        if (ticket.getStatus() == QueueStatus.WAITING) {
            ahead = (int) all.stream()
                    .filter(t -> t.getRoomName() != null && t.getRoomName().equalsIgnoreCase(ticket.getRoomName()))
                    .filter(t -> t.getStatus() == QueueStatus.WAITING)
                    .takeWhile(t -> !t.getId().equals(ticket.getId()))
                    .count();
        }

        // 3. Tiến trình bước (1: WAITING, 2: IN_PROGRESS, 3: COMPLETED)
        int step = (ticket.getStatus() == QueueStatus.COMPLETED) ? 3
                : (ticket.getStatus() == QueueStatus.IN_PROGRESS) ? 2 : 1;

        return vn.clinic.dto.PatientQueueTrackingDto.builder()
                .ticketId(ticket.getId())
                .ticketNumber(ticket.getTicketNumber())
                .patientId(ticket.getPatientId())
                .patientCode(ticket.getPatientCode())
                .patientName(ticket.getPatientName())
                .roomName(ticket.getRoomName())
                .doctorName(ticket.getDoctorName() != null ? ticket.getDoctorName() : "Bác sĩ phụ trách")
                .checkinTime(ticket.getCheckinTime())
                .estimatedTime(ticket.getEstimatedTime())
                .status(ticket.getStatus())
                .priority(ticket.getPriority())
                .currentCallingNumber(currentCalling)
                .peopleAhead(ahead)
                .stepperStep(step)
                .build();
    }

    private QueueTicket findOrThrow(String id) {
        return queueTicketRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy số thứ tự/vé khám ID: " + id));
    }

    private long maxSequenceToday(String prefix, String today) {
        return queueTicketRepository.search(null, null, null, today).stream()
                .map(QueueTicket::getTicketNumber)
                .filter(n -> n != null && n.startsWith(prefix + "-"))
                .mapToLong(n -> {
                    try {
                        return Long.parseLong(n.substring(prefix.length() + 1));
                    } catch (NumberFormatException e) {
                        return 0;
                    }
                })
                .max()
                .orElse(9);
    }
}
