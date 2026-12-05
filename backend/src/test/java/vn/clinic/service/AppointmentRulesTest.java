package vn.clinic.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import vn.clinic.exception.BusinessRuleException;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("BR-29: Bệnh nhân chỉ dời/hủy lịch trực tuyến trước giờ hẹn tối thiểu 2 giờ")
class AppointmentRulesTest {

    private static final String DATE = "2099-12-31";
    private static final String SLOT = "08:30 - 09:00";

    @Test
    @DisplayName("Giờ bắt đầu lấy từ ngày hẹn và giờ đầu của khung giờ")
    void startOfSlot() {
        assertEquals(LocalDateTime.of(2099, 12, 31, 8, 30), AppointmentRules.startOf(DATE, SLOT));
    }

    @Test
    @DisplayName("Còn hơn 2 giờ thì cho phép, còn dưới 2 giờ hoặc đã qua giờ hẹn thì từ chối")
    void cutoffWindow() {
        LocalDateTime start = LocalDateTime.of(2099, 12, 31, 8, 30);
        assertDoesNotThrow(() -> AppointmentRules.requireOnlineChangeWindow(DATE, SLOT, start.minusHours(3)));
        assertDoesNotThrow(() -> AppointmentRules.requireOnlineChangeWindow(DATE, SLOT, start.minusHours(2)));

        BusinessRuleException ex = assertThrows(BusinessRuleException.class,
                () -> AppointmentRules.requireOnlineChangeWindow(DATE, SLOT, start.minusMinutes(90)));
        assertTrue(ex.getMessage().contains("2 giờ"));
        assertThrows(BusinessRuleException.class,
                () -> AppointmentRules.requireOnlineChangeWindow(DATE, SLOT, start.plusHours(1)));
    }
}
