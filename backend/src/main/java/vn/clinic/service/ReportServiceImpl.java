package vn.clinic.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import vn.clinic.dto.ClinicDashboardStatsDto;
import vn.clinic.dto.DepartmentPerformanceDto;
import vn.clinic.model.*;
import vn.clinic.repository.*;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Số liệu điều hành tính trực tiếp từ dữ liệu đang lưu (MongoDB ở chế độ nosql), không dùng số giả lập.
 * "Hôm nay" là ngày hệ thống; các phương thức nhận {@link LocalDate} dùng cho kiểm thử với dữ liệu mẫu cố định ngày.
 */
@Slf4j
@Service
public class ReportServiceImpl implements ReportService {

    /** Ngưỡng cảnh báo tồn kho nguy cấp / thấp (đơn vị bán lẻ). */
    static final int CRITICAL_STOCK = 10;
    static final int LOW_STOCK = 30;

    private final BillRepository billRepository;
    private final QueueTicketRepository queueTicketRepository;
    private final AppointmentRepository appointmentRepository;
    private final PharmacyDrugRepository pharmacyDrugRepository;
    private final StaffAccountRepository staffAccountRepository;
    private final DoctorScheduleRepository doctorScheduleRepository;
    private final MedicalRecordRepository medicalRecordRepository;

    public ReportServiceImpl(
            BillRepository billRepository,
            QueueTicketRepository queueTicketRepository,
            AppointmentRepository appointmentRepository,
            PharmacyDrugRepository pharmacyDrugRepository,
            StaffAccountRepository staffAccountRepository,
            DoctorScheduleRepository doctorScheduleRepository,
            MedicalRecordRepository medicalRecordRepository) {
        this.billRepository = billRepository;
        this.queueTicketRepository = queueTicketRepository;
        this.appointmentRepository = appointmentRepository;
        this.pharmacyDrugRepository = pharmacyDrugRepository;
        this.staffAccountRepository = staffAccountRepository;
        this.doctorScheduleRepository = doctorScheduleRepository;
        this.medicalRecordRepository = medicalRecordRepository;
    }

    @Override
    public ClinicDashboardStatsDto getDashboardStats() {
        return getDashboardStats(LocalDate.now());
    }

    ClinicDashboardStatsDto getDashboardStats(LocalDate date) {
        String day = date.toString();

        // 1. Doanh thu: hóa đơn đã thanh toán (hôm nay theo thời điểm thu tiền, lũy kế toàn bộ)
        List<Bill> paidBills = billRepository.findAll().stream()
                .filter(b -> b.getPaymentStatus() == PaymentStatus.PAID)
                .toList();
        double revenueToday = paidBills.stream()
                .filter(b -> startsWith(b.getPaidAt() != null ? b.getPaidAt() : b.getUpdatedAt(), day))
                .mapToDouble(b -> b.getTotalAmount() != null ? b.getTotalAmount().doubleValue() : 0.0)
                .sum();
        double revenueTotal = paidBills.stream()
                .mapToDouble(b -> b.getTotalAmount() != null ? b.getTotalAmount().doubleValue() : 0.0)
                .sum();

        // 2. Lượt khám trong ngày: phiếu hàng đợi có giờ check-in thuộc hôm nay
        List<QueueTicket> todayTickets = queueTicketRepository.findAll().stream()
                .filter(t -> startsWith(t.getCheckinTime(), day))
                .toList();
        int waiting = (int) todayTickets.stream().filter(t -> t.getStatus() == QueueStatus.WAITING).count();
        int completed = (int) todayTickets.stream().filter(t -> t.getStatus() == QueueStatus.COMPLETED).count();
        int inProgress = todayTickets.size() - waiting - completed; // đang khám hoặc chờ/đã có kết quả cận lâm sàng

        // 3. Kho dược (chỉ tính thuốc đang kinh doanh)
        List<PharmacyDrug> activeDrugs = pharmacyDrugRepository.findAll().stream()
                .filter(d -> d.getStatus() != DrugStatus.DISCONTINUED)
                .toList();
        int criticalStock = (int) activeDrugs.stream().filter(d -> d.getStockQuantity() <= CRITICAL_STOCK).count();
        int lowStock = (int) activeDrugs.stream().filter(d -> d.getStockQuantity() <= LOW_STOCK).count();
        double inventoryValue = activeDrugs.stream()
                .filter(d -> d.getSalePrice() != null)
                .mapToDouble(d -> d.getSalePrice().doubleValue() * d.getStockQuantity())
                .sum();

        // 4. Nhân sự: bác sĩ có ca trực được xác nhận trong ngày / tổng nhân sự đang hoạt động
        List<StaffAccount> staff = staffAccountRepository.findAll();
        int activeStaff = (int) staff.stream().filter(s -> s.getStatus() == AccountStatus.ACTIVE).count();
        int doctorsOnDuty = (int) doctorScheduleRepository.findByDate(date).stream()
                .filter(s -> s.getStatus() == ScheduleStatus.CONFIRMED)
                .map(DoctorSchedule::getDoctorId)
                .distinct()
                .count();

        // 5. Lịch hẹn
        List<Appointment> apts = appointmentRepository.findAll();
        int confirmedApts = (int) apts.stream().filter(a -> a.getStatus() == AppointmentStatus.CONFIRMED).count();
        int checkedInApts = (int) apts.stream().filter(a -> a.getStatus() == AppointmentStatus.CHECKED_IN).count();
        int cancelledApts = (int) apts.stream().filter(a -> a.getStatus() == AppointmentStatus.CANCELLED).count();
        double completionRate = apts.isEmpty() ? 0.0 : checkedInApts * 100.0 / apts.size();

        return ClinicDashboardStatsDto.builder()
                .revenueToday(revenueToday)
                .revenueTotal(revenueTotal)
                .visitsToday(todayTickets.size())
                .visitsCompleted(completed)
                .visitsInProgress(inProgress)
                .visitsWaiting(waiting)
                .criticalStockCount(criticalStock)
                .lowStockCount(lowStock)
                .activeDoctorsCount(doctorsOnDuty)
                .totalStaffCount(activeStaff)
                .departments(getDepartmentPerformance())
                .totalAppointments(apts.size())
                .confirmedAppointments(confirmedApts)
                .checkedInAppointments(checkedInApts)
                .cancelledAppointments(cancelledApts)
                .appointmentCompletionRate(Math.round(completionRate * 10.0) / 10.0)
                .totalDrugs(activeDrugs.size())
                .pharmacyInventoryValue(inventoryValue)
                .build();
    }

    /**
     * Lượt khám và doanh thu lũy kế theo chuyên khoa, tổng hợp từ hóa đơn.
     * Chuyên khoa lấy từ bệnh án gốc của hóa đơn; hóa đơn lập tay (không có bệnh án) xếp theo phòng khám.
     */
    @Override
    public List<DepartmentPerformanceDto> getDepartmentPerformance() {
        Map<String, int[]> visits = new LinkedHashMap<>();
        Map<String, Double> revenue = new LinkedHashMap<>();
        for (Bill b : billRepository.findAll()) {
            if (b.getPaymentStatus() == PaymentStatus.CANCELLED) continue;
            String dept = departmentOf(b);
            visits.computeIfAbsent(dept, k -> new int[1])[0]++;
            double paid = (b.getPaymentStatus() == PaymentStatus.PAID && b.getTotalAmount() != null)
                    ? b.getTotalAmount().doubleValue() : 0.0;
            revenue.merge(dept, paid, Double::sum);
        }
        double total = revenue.values().stream().mapToDouble(Double::doubleValue).sum();
        return visits.keySet().stream()
                .map(dept -> DepartmentPerformanceDto.builder()
                        .department(dept)
                        .visitCount(visits.get(dept)[0])
                        .revenue(revenue.get(dept))
                        .percentage(total > 0 ? Math.round(revenue.get(dept) * 1000.0 / total) / 10.0 : 0.0)
                        .build())
                .sorted(Comparator.comparingDouble(DepartmentPerformanceDto::getRevenue).reversed())
                .collect(Collectors.toList());
    }

    private String departmentOf(Bill bill) {
        if (bill.getRecordId() != null) {
            Optional<MedicalRecord> record = medicalRecordRepository.findById(bill.getRecordId());
            if (record.isPresent() && record.get().getDepartment() != null) {
                return record.get().getDepartment();
            }
        }
        return bill.getRoomName() != null ? bill.getRoomName() : "Chưa phân loại";
    }

    private static boolean startsWith(String value, String prefix) {
        return value != null && value.startsWith(prefix);
    }

    @Override
    public Map<String, Object> exportExecutiveSummaryReport() {
        ClinicDashboardStatsDto stats = getDashboardStats();
        Map<String, Object> report = new LinkedHashMap<>();
        report.put("reportTitle", "BÁO CÁO ĐIỀU HÀNH & GIÁM SÁT TOÀN DIỆN PHÒNG KHÁM");
        report.put("exportDate", LocalDate.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy")));
        report.put("generatedBy", "Ban Giám Đốc Phòng Khám Smart Clinic");
        report.put("revenueSummary", Map.of(
                "today", stats.getRevenueToday(),
                "total", stats.getRevenueTotal()
        ));
        report.put("visitSummary", Map.of(
                "totalVisits", stats.getVisitsToday(),
                "completed", stats.getVisitsCompleted(),
                "inProgress", stats.getVisitsInProgress(),
                "waiting", stats.getVisitsWaiting()
        ));
        report.put("pharmacyAlerts", Map.of(
                "criticalStockItems", stats.getCriticalStockCount(),
                "lowStockItems", stats.getLowStockCount(),
                "totalInventoryValue", stats.getPharmacyInventoryValue()
        ));
        report.put("departments", stats.getDepartments());
        return report;
    }
}
