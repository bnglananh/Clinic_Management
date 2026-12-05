package vn.clinic.service;

import vn.clinic.exception.BusinessRuleException;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Quy tắc thời gian của lịch hẹn dùng chung giữa controller và service. */
public final class AppointmentRules {

    /** BR-29: bệnh nhân chỉ được tự dời/hủy lịch khi còn ít nhất 2 giờ trước giờ hẹn. */
    public static final Duration ONLINE_CHANGE_CUTOFF = Duration.ofHours(2);

    private static final Pattern START_TIME = Pattern.compile("(\\d{1,2}):(\\d{2})");

    private AppointmentRules() {
    }

    /** Giờ bắt đầu của lịch hẹn: ngày yyyy-MM-dd + giờ đầu của khung "HH:mm - HH:mm". */
    public static LocalDateTime startOf(String appointmentDate, String timeSlot) {
        try {
            LocalDate date = LocalDate.parse(appointmentDate);
            Matcher m = timeSlot == null ? null : START_TIME.matcher(timeSlot);
            if (m == null || !m.find()) {
                throw new BusinessRuleException("Khung giờ hẹn không hợp lệ: " + timeSlot);
            }
            return date.atTime(LocalTime.of(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2))));
        } catch (DateTimeParseException e) {
            throw new BusinessRuleException("Ngày hẹn không hợp lệ: " + appointmentDate);
        }
    }

    /**
     * BR-29: từ chối khi bệnh nhân tự dời hoặc hủy lịch lúc còn dưới 2 giờ (hoặc đã qua giờ hẹn).
     * Lễ tân, bác sĩ, quản trị viên không bị giới hạn này (thay đổi tại quầy, UC10).
     */
    public static void requireOnlineChangeWindow(String appointmentDate, String timeSlot, LocalDateTime now) {
        LocalDateTime start = startOf(appointmentDate, timeSlot);
        if (now.isAfter(start.minus(ONLINE_CHANGE_CUTOFF))) {
            throw new BusinessRuleException("Chỉ được dời hoặc hủy lịch hẹn trực tuyến trước giờ hẹn tối thiểu 2 giờ. "
                    + "Vui lòng liên hệ quầy lễ tân để được hỗ trợ.");
        }
    }

    /** Không đặt / dời lịch vào ngày đã qua hoặc khung giờ hôm nay đã bắt đầu. */
    public static void requireNotStarted(String appointmentDate, String timeSlot, LocalDateTime now) {
        LocalDateTime start = startOf(appointmentDate, timeSlot);
        if (!start.isAfter(now)) {
            throw new BusinessRuleException(start.toLocalDate().isBefore(now.toLocalDate())
                    ? "Không thể đặt lịch hẹn cho ngày trong quá khứ."
                    : "Khung giờ " + timeSlot + " hôm nay đã qua. Vui lòng chọn khung giờ muộn hơn.");
        }
    }
}
