package vn.clinic.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import vn.clinic.dto.FollowUpDueDto;
import vn.clinic.dto.SendNotificationRequest;
import vn.clinic.model.Appointment;
import vn.clinic.model.AppointmentStatus;
import vn.clinic.model.MedicalRecord;
import vn.clinic.model.Notification;
import vn.clinic.model.NotificationType;
import vn.clinic.repository.AppointmentRepository;
import vn.clinic.repository.MedicalRecordRepository;
import vn.clinic.repository.NotificationRepository;

import java.time.LocalDate;
import java.util.*;

/**
 * UC08 – Tự động phát hiện các hồ sơ bệnh án có lịch hẹn tái khám (followUpDays > 0)
 * mà bệnh nhân chưa đặt lịch hẹn mới và gửi thông báo nhắc tái khám (chống gửi trùng theo recordId).
 */
@Slf4j
@Service
public class FollowUpReminderService {

    private final MedicalRecordRepository medicalRecordRepository;
    private final AppointmentRepository appointmentRepository;
    private final NotificationRepository notificationRepository;
    private final NotificationService notificationService;

    public FollowUpReminderService(MedicalRecordRepository medicalRecordRepository,
                                   AppointmentRepository appointmentRepository,
                                   NotificationRepository notificationRepository,
                                   NotificationService notificationService) {
        this.medicalRecordRepository = medicalRecordRepository;
        this.appointmentRepository = appointmentRepository;
        this.notificationRepository = notificationRepository;
        this.notificationService = notificationService;
    }

    public List<FollowUpDueDto> findDueFollowUps() {
        List<MedicalRecord> records = medicalRecordRepository.findAll();
        List<Appointment> appointments = appointmentRepository.findAll();

        List<FollowUpDueDto> result = new ArrayList<>();
        for (MedicalRecord r : records) {
            if (!r.isLocked() || r.getFollowUpDays() == null || r.getFollowUpDays() <= 0) continue;
            if (r.getVisitDate() == null || r.getVisitDate().length() < 10) continue;

            LocalDate visitDate;
            try {
                visitDate = LocalDate.parse(r.getVisitDate().substring(0, 10));
            } catch (Exception e) {
                continue;
            }
            LocalDate expectedDate = visitDate.plusDays(r.getFollowUpDays());

            boolean hasUpcomingAppointment = appointments.stream().anyMatch(a ->
                    Objects.equals(a.getPatientId(), r.getPatientId())
                            && (a.getStatus() == AppointmentStatus.PENDING || a.getStatus() == AppointmentStatus.CONFIRMED)
                            && a.getAppointmentDate() != null
                            && a.getAppointmentDate().compareTo(r.getVisitDate().substring(0, 10)) > 0);
            if (hasUpcomingAppointment) continue;

            boolean alreadyReminded = r.getPatientId() != null
                    && notificationRepository.findByUserIdAndType(r.getPatientId(), NotificationType.APPOINTMENT)
                    .stream().anyMatch(n -> Objects.equals(r.getId(), n.getReferenceId()));

            result.add(FollowUpDueDto.builder()
                    .recordId(r.getId())
                    .visitCode(r.getVisitCode())
                    .patientId(r.getPatientId())
                    .patientName(r.getPatientName())
                    .department(r.getDepartment())
                    .doctorName(r.getDoctorName())
                    .visitDate(visitDate.toString())
                    .followUpDays(r.getFollowUpDays())
                    .expectedFollowUpDate(expectedDate.toString())
                    .alreadyReminded(alreadyReminded)
                    .build());
        }

        result.sort(Comparator.comparing(FollowUpDueDto::getExpectedFollowUpDate));
        return result;
    }

    public Map<String, Object> sendRemindersForDueFollowUps() {
        List<FollowUpDueDto> due = findDueFollowUps();
        int sent = 0;
        for (FollowUpDueDto item : due) {
            if (item.isAlreadyReminded() || item.getPatientId() == null) continue;
            notificationService.sendNotification(SendNotificationRequest.builder()
                    .userId(item.getPatientId())
                    .title("Nhắc lịch tái khám định kỳ")
                    .content(String.format(
                            "Bạn có lịch hẹn tái khám %s với BS. %s dự kiến ngày %s (theo bệnh án %s). Vui lòng đặt lịch trước để được ưu tiên khung giờ.",
                            item.getDepartment() != null ? item.getDepartment() : "chuyên khoa",
                            item.getDoctorName() != null ? item.getDoctorName() : "phụ trách",
                            item.getExpectedFollowUpDate(),
                            item.getVisitCode()))
                    .type(NotificationType.APPOINTMENT)
                    .referenceId(item.getRecordId())
                    .build());
            sent++;
        }
        if (sent > 0) {
            log.info("Đã gửi {} thông báo nhắc lịch tái khám tự động (tổng {} hồ sơ đến hạn).", sent, due.size());
        }
        return Map.of("totalDue", due.size(), "sentCount", sent);
    }

    @Scheduled(cron = "0 0 8 * * *")
    public void scheduledMorningFollowUpReminder() {
        sendRemindersForDueFollowUps();
    }
}
