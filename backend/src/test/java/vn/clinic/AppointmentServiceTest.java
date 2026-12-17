package vn.clinic;

import vn.clinic.store.memory.InMemoryStores;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import vn.clinic.dto.AppointmentDto;
import vn.clinic.dto.CancelAppointmentRequest;
import vn.clinic.dto.CreateAppointmentRequest;
import vn.clinic.dto.RescheduleAppointmentRequest;
import vn.clinic.exception.BusinessRuleException;
import vn.clinic.model.AppointmentStatus;
import vn.clinic.repository.InMemoryAppointmentRepository;
import vn.clinic.repository.InMemoryNotificationRepository;
import vn.clinic.repository.InMemoryPatientProfileRepository;
import vn.clinic.service.AppointmentService;
import vn.clinic.service.AppointmentServiceImpl;
import vn.clinic.service.NotificationServiceImpl;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class AppointmentServiceTest {

    private InMemoryAppointmentRepository appointmentRepo;
    private InMemoryPatientProfileRepository patientRepo;
    private AppointmentService appointmentService;

    @BeforeEach
    void setUp() {
        appointmentRepo = new InMemoryAppointmentRepository();
        appointmentRepo.initMockData();

        patientRepo = new InMemoryPatientProfileRepository();
        patientRepo.initMockData();

        InMemoryNotificationRepository notifRepo = new InMemoryNotificationRepository();
        notifRepo.initMockData();
        NotificationServiceImpl notifService = new NotificationServiceImpl(notifRepo);

        appointmentService = new AppointmentServiceImpl(appointmentRepo, patientRepo, notifService, new InMemoryStores.InMemorySlotLockStore(), new InMemoryStores.InMemoryLeaderboard());
    }

    @Test
    @DisplayName("UC02: Đặt lịch hẹn mới thành công")
    void testCreateAppointment_Success() {
        String date = LocalDate.now().plusDays(7).toString();
        CreateAppointmentRequest request = CreateAppointmentRequest.builder()
                .patientName("Hoàng Minh Tuấn")
                .phone("0912345678")
                .department("Khoa Tim Mạch")
                .doctorId("usr-doc-01")
                .doctorName("TS.BS Trần Minh Hoàng")
                .appointmentDate(date)
                .timeSlot("14:00 - 14:15")
                .reasonForVisit("Khám sàng lọc tim mạch")
                .build();

        AppointmentDto created = appointmentService.createAppointment(request);

        assertNotNull(created);
        assertNotNull(created.getId());
        assertTrue(created.getAppointmentCode().startsWith("LH-2026-"));
        assertEquals(AppointmentStatus.CONFIRMED, created.getStatus());
        assertEquals("Hoàng Minh Tuấn", created.getPatientName());
        assertEquals(date, created.getAppointmentDate());
    }

    @Test
    @DisplayName("UC02: Từ chối khung giờ không thuộc lưới 15 phút chuẩn (gọi API trực tiếp)")
    void testCreateAppointment_NonStandardSlot_Rejected() {
        String date = LocalDate.now().plusDays(7).toString();
        for (String bad : new String[]{"03:00 - 03:15", "09:07 - 09:22", "10:37", "12:00 - 12:15"}) {
            assertThrows(BusinessRuleException.class, () -> appointmentService.createAppointment(CreateAppointmentRequest.builder()
                    .patientName("Hoàng Minh Tuấn").phone("0912345678").department("Khoa Tim Mạch")
                    .doctorId("usr-doc-01").doctorName("TS.BS Trần Minh Hoàng")
                    .appointmentDate(date).timeSlot(bad).reasonForVisit("Khám").build()), bad);
        }
    }

    @Test
    @DisplayName("UC02 (BR-05): Từ chối đặt trùng khung giờ bác sĩ đã có lịch hẹn")
    void testCreateAppointment_DuplicateSlot_ThrowsBusinessRuleException() {
        String date = LocalDate.now().plusDays(7).toString();
        appointmentService.createAppointment(CreateAppointmentRequest.builder()
                .patientName("Trần Thị Hạnh")
                .phone("0911223344")
                .department("Khoa Tim Mạch")
                .doctorId("usr-doc-01")
                .doctorName("TS.BS Trần Minh Hoàng")
                .appointmentDate(date)
                .timeSlot("09:00 - 09:15")
                .reasonForVisit("Tái khám")
                .build());

        CreateAppointmentRequest request = CreateAppointmentRequest.builder()
                .patientName("Lê Văn Nam")
                .phone("0933445566")
                .department("Khoa Tim Mạch")
                .doctorId("usr-doc-01")
                .doctorName("TS.BS Trần Minh Hoàng")
                .appointmentDate(date)
                .timeSlot("09:00 - 09:15") // Trùng với lịch vừa đặt ở trên
                .reasonForVisit("Đau ngực")
                .build();

        BusinessRuleException ex = assertThrows(BusinessRuleException.class, () ->
                appointmentService.createAppointment(request)
        );
        assertTrue(ex.getMessage().contains("Bác sĩ đã có lịch hẹn"));
    }

    @Test
    @DisplayName("UC03 & UC010: Dời lịch hẹn thành công")
    void testRescheduleAppointment_Success() {
        String newDate = java.time.LocalDate.now().plusDays(7).toString();
        RescheduleAppointmentRequest request = RescheduleAppointmentRequest.builder()
                .newAppointmentDate(newDate)
                .newTimeSlot("15:00 - 15:15")
                .reason("Bận công tác đột xuất")
                .build();

        AppointmentDto updated = appointmentService.rescheduleAppointment("apt-03", request);

        assertEquals(newDate, updated.getAppointmentDate());
        assertEquals("15:00 - 15:15", updated.getTimeSlot());
        assertTrue(updated.getNotes().contains("Dời lịch: Bận công tác đột xuất"));
    }

    @Test
    @DisplayName("UC03: Không cho dời lịch về ngày đã qua")
    void testRescheduleAppointment_PastDate_ThrowsException() {
        RescheduleAppointmentRequest request = RescheduleAppointmentRequest.builder()
                .newAppointmentDate(java.time.LocalDate.now().minusDays(1).toString())
                .newTimeSlot("15:00 - 15:15")
                .build();
        assertThrows(BusinessRuleException.class, () -> appointmentService.rescheduleAppointment("apt-03", request));
    }

    @Test
    @DisplayName("UC03: Không cho phép dời lịch hẹn đã tiếp nhận khám (CHECKED_IN)")
    void testRescheduleAppointment_CheckedIn_ThrowsException() {
        RescheduleAppointmentRequest request = RescheduleAppointmentRequest.builder()
                .newAppointmentDate("2026-10-12")
                .newTimeSlot("15:00 - 15:15")
                .build();

        // apt-01 đã ở trạng thái CHECKED_IN
        BusinessRuleException ex = assertThrows(BusinessRuleException.class, () ->
                appointmentService.rescheduleAppointment("apt-01", request)
        );
        assertTrue(ex.getMessage().contains("đã được tiếp nhận khám"));
    }

    @Test
    @DisplayName("UC03 & UC010: Hủy lịch hẹn thành công")
    void testCancelAppointment_Success() {
        CancelAppointmentRequest request = CancelAppointmentRequest.builder()
                .reason("Bệnh nhân khỏe lại, không cần khám")
                .build();

        AppointmentDto cancelled = appointmentService.cancelAppointment("apt-03", request);

        assertEquals(AppointmentStatus.CANCELLED, cancelled.getStatus());
        assertEquals("Bệnh nhân khỏe lại, không cần khám", cancelled.getCancelReason());
    }

    @Test
    @DisplayName("UC03: Không cho phép hủy lịch hẹn đã tiếp nhận khám (CHECKED_IN)")
    void testCancelAppointment_CheckedIn_ThrowsException() {
        BusinessRuleException ex = assertThrows(BusinessRuleException.class, () ->
                appointmentService.cancelAppointment("apt-01", new CancelAppointmentRequest("Muốn hủy"))
        );
        assertTrue(ex.getMessage().contains("đã được tiếp nhận khám"));
    }

    @Test
    @DisplayName("UC010: Tra cứu và lọc lịch hẹn theo tiêu chí")
    void testGetAppointments_Filter() {
        List<AppointmentDto> results = appointmentService.getAppointments("2026-10-05", "usr-doc-01", null, null, null);
        assertFalse(results.isEmpty());
        assertTrue(results.stream().allMatch(a -> a.getAppointmentDate().equals("2026-10-05")));
    }

    @Test
    @DisplayName("UC02: Khung giờ 15 phút, tối đa 1 bệnh nhân/bác sĩ — đặt xong trừ ngay về 0 và hủy thì mở lại")
    void testAvailableSlots_15Min_SinglePatient_DeductsAndRestores() {
        String date = LocalDate.now().plusDays(10).toString();
        var before = appointmentService.getAvailableSlots("usr-doc-01", date, "usr-pat-01");
        assertEquals(40, before.size(), "Phải có 40 khung giờ 15 phút (14 sáng + 14 chiều + 12 tối)");
        assertTrue(before.stream().anyMatch(s -> "TỐI".equals(s.getPeriod()) && "20:15 - 20:30".equals(s.getTime())));
        var slot0900 = before.stream().filter(s -> s.getTime().equals("09:00 - 09:15")).findFirst().orElseThrow();
        assertEquals(1, slot0900.getMaxSeats());
        assertEquals(1, slot0900.getAvailableSeats());
        assertEquals("AVAILABLE", slot0900.getStatus());

        AppointmentDto created = appointmentService.createAppointment(CreateAppointmentRequest.builder()
                .patientId("usr-pat-01")
                .patientName("Phạm Văn An")
                .phone("0977889900")
                .department("Khoa Tim Mạch")
                .doctorId("usr-doc-01")
                .doctorName("TS.BS Trần Minh Hoàng")
                .appointmentDate(date)
                .timeSlot("09:00 - 09:15")
                .reasonForVisit("Khám tim mạch định kỳ")
                .build());

        var afterBook = appointmentService.getAvailableSlots("usr-doc-01", date, "usr-pat-02");
        var bookedSlot = afterBook.stream().filter(s -> s.getTime().equals("09:00 - 09:15")).findFirst().orElseThrow();
        assertEquals(0, bookedSlot.getAvailableSeats(), "Đặt xong phải trừ về 0 chỗ");
        assertEquals("BOOKED", bookedSlot.getStatus());

        // Bệnh nhân khác không thể đặt trùng khung giờ 09:00 - 09:15 hoặc chồng lấn 09:00 - 09:30
        assertThrows(BusinessRuleException.class, () -> appointmentService.createAppointment(CreateAppointmentRequest.builder()
                .patientName("Nguyễn Văn B")
                .phone("0911223344")
                .department("Khoa Tim Mạch")
                .doctorId("usr-doc-01")
                .appointmentDate(date)
                .timeSlot("09:00 - 09:30")
                .reasonForVisit("Đặt đè khung giờ")
                .build()));

        // Hủy lịch thì slot phải mở lại 1/1 chỗ
        appointmentService.cancelAppointment(created.getId(), new CancelAppointmentRequest("Đổi kế hoạch"));
        var afterCancel = appointmentService.getAvailableSlots("usr-doc-01", date, "usr-pat-02");
        var restoredSlot = afterCancel.stream().filter(s -> s.getTime().equals("09:00 - 09:15")).findFirst().orElseThrow();
        assertEquals(1, restoredSlot.getAvailableSeats());
        assertEquals("AVAILABLE", restoredSlot.getStatus());
    }
}
