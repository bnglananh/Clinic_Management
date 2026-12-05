package vn.clinic.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.clinic.dto.ClinicDashboardStatsDto;
import vn.clinic.dto.DepartmentPerformanceDto;
import vn.clinic.repository.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class ReportServiceTest {

    private BillRepository billRepository;
    private QueueTicketRepository queueTicketRepository;
    private AppointmentRepository appointmentRepository;
    private PharmacyDrugRepository pharmacyDrugRepository;
    private StaffAccountRepository staffAccountRepository;
    private InMemoryDoctorScheduleRepository doctorScheduleRepository;
    private InMemoryMedicalRecordRepository medicalRecordRepository;

    /** Ngày của dữ liệu mẫu trong bộ nhớ (phiếu hàng đợi, hóa đơn). */
    private static final LocalDate SAMPLE_DAY = LocalDate.of(2026, 10, 5);

    private ReportService reportService;

    @BeforeEach
    void setUp() {
        billRepository = new InMemoryBillRepository();
        ((InMemoryBillRepository) billRepository).init();

        queueTicketRepository = new InMemoryQueueTicketRepository();
        ((InMemoryQueueTicketRepository) queueTicketRepository).initMockData();

        appointmentRepository = new InMemoryAppointmentRepository();
        ((InMemoryAppointmentRepository) appointmentRepository).initMockData();

        pharmacyDrugRepository = new InMemoryPharmacyDrugRepository();
        ((InMemoryPharmacyDrugRepository) pharmacyDrugRepository).init();

        staffAccountRepository = new InMemoryStaffAccountRepository();
        ((InMemoryStaffAccountRepository) staffAccountRepository).initMockData();

        doctorScheduleRepository = new InMemoryDoctorScheduleRepository();
        doctorScheduleRepository.init(); // ca trực mẫu bắt đầu từ ngày hiện tại

        medicalRecordRepository = new InMemoryMedicalRecordRepository();
        medicalRecordRepository.init();

        reportService = new ReportServiceImpl(
                billRepository,
                queueTicketRepository,
                appointmentRepository,
                pharmacyDrugRepository,
                staffAccountRepository,
                doctorScheduleRepository,
                medicalRecordRepository
        );
    }

    @Test
    @DisplayName("UC024: Bảng điều khiển tính từ dữ liệu thật trong ngày (doanh thu, lượt khám, kho dược)")
    void testGetDashboardStats_Success() {
        ClinicDashboardStatsDto stats = ((ReportServiceImpl) reportService).getDashboardStats(SAMPLE_DAY);

        assertNotNull(stats);
        assertEquals(880000 + 640000, stats.getRevenueToday(), 0.01);   // 2 hóa đơn PAID thu ngày 05/10
        assertEquals(stats.getRevenueToday(), stats.getRevenueTotal(), 0.01);
        assertEquals(6, stats.getVisitsToday());
        assertEquals(1, stats.getVisitsCompleted());
        assertEquals(4, stats.getVisitsWaiting());
        assertEquals(1, stats.getVisitsInProgress());
        assertTrue(stats.getCriticalStockCount() > 0); // Có thuốc tồn <= 10
        assertNotNull(stats.getDepartments());
        assertFalse(stats.getDepartments().isEmpty());
    }

    @Test
    @DisplayName("UC024: Ngày không có hoạt động thì trả về 0, không dùng số giả lập")
    void testGetDashboardStats_EmptyDayHasNoFakeNumbers() {
        ClinicDashboardStatsDto stats = ((ReportServiceImpl) reportService).getDashboardStats(LocalDate.of(2020, 1, 1));

        assertEquals(0.0, stats.getRevenueToday());
        assertEquals(0, stats.getVisitsToday());
        assertEquals(0, stats.getActiveDoctorsCount());
    }

    @Test
    @DisplayName("UC024: Bác sĩ đang trực = số bác sĩ có ca trực được xác nhận trong ngày")
    void testDoctorsOnDutyToday() {
        long expected = doctorScheduleRepository.findByDate(LocalDate.now()).stream()
                .filter(s -> s.getStatus() == vn.clinic.model.ScheduleStatus.CONFIRMED)
                .map(vn.clinic.model.DoctorSchedule::getDoctorId).distinct().count();

        assertTrue(expected > 0);
        assertEquals(expected, reportService.getDashboardStats().getActiveDoctorsCount());
    }

    @Test
    @DisplayName("UC024: Hiệu suất theo chuyên khoa tổng hợp từ hóa đơn, tỷ lệ doanh thu cộng lại 100%")
    void testGetDepartmentPerformance_Success() {
        List<DepartmentPerformanceDto> depts = reportService.getDepartmentPerformance();

        assertNotNull(depts);
        assertFalse(depts.isEmpty());
        assertEquals(3, depts.stream().mapToInt(DepartmentPerformanceDto::getVisitCount).sum()); // 3 hóa đơn mẫu
        assertEquals(100.0, depts.stream().mapToDouble(DepartmentPerformanceDto::getPercentage).sum(), 0.2);
        for (int i = 1; i < depts.size(); i++) {
            assertTrue(depts.get(i - 1).getRevenue() >= depts.get(i).getRevenue()); // sắp theo doanh thu giảm dần
        }
    }

    @Test
    @DisplayName("UC024: Xuất báo cáo viện phí & vận hành tổng hợp")
    void testExportExecutiveSummaryReport_Success() {
        Map<String, Object> report = reportService.exportExecutiveSummaryReport();

        assertNotNull(report);
        assertTrue(report.containsKey("reportTitle"));
        assertTrue(report.containsKey("revenueSummary"));
        assertTrue(report.containsKey("visitSummary"));
        assertTrue(report.containsKey("pharmacyAlerts"));
    }
}
