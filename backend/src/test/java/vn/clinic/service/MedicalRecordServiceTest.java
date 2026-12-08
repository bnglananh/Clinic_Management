package vn.clinic.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.ArgumentCaptor;
import vn.clinic.dto.BillDto;
import vn.clinic.dto.CreateBillRequest;
import vn.clinic.dto.CreateMedicalRecordRequest;
import vn.clinic.dto.MedicalRecordDto;
import vn.clinic.model.Bill;
import vn.clinic.model.BillItemType;
import vn.clinic.model.ClinicalServiceOrder;
import vn.clinic.model.DiagnosisItem;
import vn.clinic.model.PrescriptionItem;
import vn.clinic.model.VitalSigns;
import vn.clinic.repository.InMemoryBillRepository;
import vn.clinic.repository.InMemoryMedicalRecordRepository;
import vn.clinic.repository.InMemoryMedicalServiceRepository;
import vn.clinic.repository.InMemoryPharmacyDrugRepository;
import vn.clinic.repository.MedicalRecordRepository;
import vn.clinic.repository.PatientProfileRepository;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MedicalRecordServiceTest {

    private MedicalRecordRepository medicalRecordRepository;

    @Mock
    private PatientProfileRepository patientProfileRepository;

    @Mock
    private BillingService billingService;

    private InMemoryBillRepository billRepository;
    private MedicalRecordService medicalRecordService;

    @BeforeEach
    void setUp() {
        medicalRecordRepository = new InMemoryMedicalRecordRepository();
        ((InMemoryMedicalRecordRepository) medicalRecordRepository).init();

        billRepository = new InMemoryBillRepository();
        billRepository.init();
        InMemoryMedicalServiceRepository serviceRepository = new InMemoryMedicalServiceRepository();
        serviceRepository.init();
        InMemoryPharmacyDrugRepository drugRepository = new InMemoryPharmacyDrugRepository();
        drugRepository.init();

        lenient().when(billingService.createBill(any()))
                .thenReturn(BillDto.builder().id("bill-stub").billCode("HD-STUB").build());

        medicalRecordService = new MedicalRecordServiceImpl(
                medicalRecordRepository,
                patientProfileRepository,
                new vn.clinic.store.memory.InMemoryTimeSeriesStores.InMemoryVitalSignsHistoryStore(),
                billingService,
                billRepository,
                serviceRepository,
                drugRepository
        );
    }

    @Test
    @DisplayName("UC06: Tra cứu lịch sử khám bệnh của bệnh nhân")
    void testGetPatientRecords_ReturnsList() {
        // REC-01 thuộc về p-004 (Đặng Kim Chi)
        List<MedicalRecordDto> records = medicalRecordService.getPatientRecords("p-004", null, "ALL", null);

        assertNotNull(records);
        assertFalse(records.isEmpty());
        assertEquals("p-004", records.get(0).getPatientId());
        assertEquals("EMR-2026-0012", records.get(0).getVisitCode());
        assertEquals("Khoa Tim Mạch", records.get(0).getDepartment());
    }

    @Test
    @DisplayName("UC06: Bộ lọc lịch sử khám theo chuyên khoa và từ khóa")
    void testGetPatientRecords_FilterDepartmentAndKeyword() {
        List<MedicalRecordDto> filtered = medicalRecordService.getPatientRecords("p-004", "huyết áp", "Khoa Tim Mạch", 2026);

        assertNotNull(filtered);
        assertEquals(1, filtered.size());
        assertEquals("I10", filtered.get(0).getDiagnoses().get(0).getCode());
    }

    @Test
    @DisplayName("UC05: Tra cứu chi tiết hồ sơ khám theo ID (sinh hiệu, chẩn đoán ICD-10, dịch vụ, thuốc)")
    void testGetRecordById_Success() {
        MedicalRecordDto record = medicalRecordService.getRecordById("REC-01");

        assertNotNull(record);
        assertEquals("REC-01", record.getId());
        assertEquals("EMR-2026-0012", record.getVisitCode());
        assertNotNull(record.getVitals());
        assertEquals("142/90 mmHg", record.getVitals().getBloodPressure());
        assertEquals(84, record.getVitals().getHeartRate());
        assertEquals(2, record.getDiagnoses().size());
        assertEquals(2, record.getServices().size());
        assertEquals(1, record.getPrescriptions().size());
        assertTrue(record.isLocked());
    }

    @Test
    @DisplayName("UC05: Tra cứu hồ sơ bệnh án theo mã lượt khám visitCode")
    void testGetRecordByVisitCode_Success() {
        MedicalRecordDto record = medicalRecordService.getRecordByVisitCode("EMR-2026-0008");

        assertNotNull(record);
        assertEquals("REC-02", record.getId());
        assertEquals("Lê Thị Thu Thảo", record.getPatientName());
        assertEquals("K21.0", record.getDiagnoses().get(0).getCode());
    }

    @Test
    @DisplayName("Lưu mới hồ sơ bệnh án và khóa hồ sơ BR-23")
    void testCreateAndLockRecord() {
        CreateMedicalRecordRequest req = CreateMedicalRecordRequest.builder()
                .visitId("vis-test-99")
                .patientId("p-001")
                .department("Khoa Ngoại")
                .doctorName("BS. Nguyễn Văn A")
                .chiefComplaint("Đau khớp gối")
                .vitals(VitalSigns.builder().bloodPressure("120/80 mmHg").heartRate(75).temperature(36.5).build())
                .diagnoses(List.of(new DiagnosisItem("M17", "Thoái hóa khớp gối", true)))
                .build();

        MedicalRecordDto created = medicalRecordService.createRecord(req);
        assertNotNull(created);
        assertNotNull(created.getVisitCode());
        assertFalse(created.isLocked());

        // Khóa hồ sơ
        MedicalRecordDto locked = medicalRecordService.lockRecord(created.getId());
        assertTrue(locked.isLocked());
    }

    @Test
    @DisplayName("Khóa bệnh án lập hóa đơn: phí khám + dịch vụ + thuốc trong kho (giá bán, có drugId)")
    void testLockRecord_CreatesBillFromRecord() {
        when(billingService.createBill(any())).thenAnswer(inv -> {
            CreateBillRequest r = inv.getArgument(0);
            billRepository.save(Bill.builder().id("bill-new").billCode("HD-TEST")
                    .visitId(r.getVisitId()).recordId(r.getRecordId()).patientId(r.getPatientId()).build());
            return BillDto.builder().id("bill-new").billCode("HD-TEST").totalAmount(java.math.BigDecimal.ZERO).build();
        });

        MedicalRecordDto created = medicalRecordService.createRecord(CreateMedicalRecordRequest.builder()
                .visitId("VISIT-A-021")
                .patientId("p-001")
                .roomName("Phòng khám Nội 101")
                .services(List.of(ClinicalServiceOrder.builder().name("ECG").price(100000.0).status("ORDERED").build()))
                .prescriptions(List.of(
                        PrescriptionItem.builder().drugId("DRUG-06").code("PLA75").name("Plavix 75mg").quantity(2).build(),
                        PrescriptionItem.builder().code("NEX40").name("Nexium 40mg").quantity(1).build(),
                        PrescriptionItem.builder().name("Thuốc ngoài danh mục").quantity(1).build()))
                .build());

        medicalRecordService.lockRecord(created.getId());

        ArgumentCaptor<CreateBillRequest> captor = ArgumentCaptor.forClass(CreateBillRequest.class);
        verify(billingService).createBill(captor.capture());
        CreateBillRequest bill = captor.getValue();
        assertEquals(created.getId(), bill.getRecordId());
        assertEquals("A-021", bill.getTicketNumber());

        var items = bill.getItems();
        assertEquals(BillItemType.CONSULTATION, items.get(0).getType());
        assertEquals(0, java.math.BigDecimal.valueOf(200000).compareTo(items.get(0).getUnitPrice())); // KB-TIMMACH – Phòng khám Nội 101
        assertEquals(BillItemType.SERVICE, items.get(1).getType());
        assertEquals(0, java.math.BigDecimal.valueOf(100000).compareTo(items.get(1).getUnitPrice()));

        var medicines = items.stream().filter(i -> i.getType() == BillItemType.MEDICINE).toList();
        assertEquals(2, medicines.size(), "Thuốc không có trong kho không được tính tiền");
        assertEquals("DRUG-06", medicines.get(0).getDrugId());
        assertEquals(0, java.math.BigDecimal.valueOf(530000).compareTo(medicines.get(0).getUnitPrice()));
        assertEquals(2, medicines.get(0).getQuantity());
        assertEquals("DRUG-03", medicines.get(1).getDrugId());
        assertTrue(bill.getNotes().contains("Thuốc ngoài danh mục"));

        // Gọi khóa lại không lập hóa đơn thứ hai
        medicalRecordService.lockRecord(created.getId());
        verify(billingService, times(1)).createBill(any());
    }

    @Test
    @DisplayName("UC016 & BR-07: Đẩy đi 2 phòng CLS -> hoàn tất 1/2 giữ WAITING_RESULTS, xong 2/2 tự chuyển RESULTS_READY")
    void testCompleteClinicalOrders_TwoRoomsSequentialToResultsReady() {
        var queueRepo = new vn.clinic.repository.InMemoryQueueTicketRepository();
        queueRepo.save(vn.clinic.model.QueueTicket.builder()
                .id("q-cls-2")
                .ticketNumber("A-055")
                .patientId("p-cls-2")
                .patientName("Nguyễn Văn Hai Phòng")
                .status(vn.clinic.model.QueueStatus.WAITING_RESULTS)
                .roomName("Phòng Khám Nội 101")
                .build());
        ((MedicalRecordServiceImpl) medicalRecordService).setQueueTicketRepository(queueRepo);

        CreateMedicalRecordRequest req = CreateMedicalRecordRequest.builder()
                .visitId("VISIT-A-055")
                .patientId("p-cls-2")
                .roomName("Phòng Khám Nội 101")
                .doctorName("TS.BS Trần Minh Hoàng")
                .services(List.of(
                        new ClinicalServiceOrder("XÉT NGHIỆM", "Tổng phân tích tế bào máu", null, 120000.0, "PENDING"),
                        new ClinicalServiceOrder("CHẨN ĐOÁN HÌNH ẢNH", "Siêu âm ổ bụng tổng quát", null, 250000.0, "PENDING")
                ))
                .build();

        MedicalRecordDto draft = medicalRecordService.createRecord(req);

        // Phòng Xét Nghiệm trả kết quả dịch vụ 1/2 -> vẫn WAITING_RESULTS
        medicalRecordService.completeClinicalOrder(draft.getId(), 0, "BC 6.8 G/L, HC 4.5 T/L bình thường", "BS.CKI Nguyễn Minh Khoa");
        assertEquals(vn.clinic.model.QueueStatus.WAITING_RESULTS, queueRepo.findById("q-cls-2").orElseThrow().getStatus());

        // Phòng CĐHA trả kết quả dịch vụ 2/2 -> tự động chuyển sang RESULTS_READY
        MedicalRecordDto afterSecond = medicalRecordService.completeClinicalOrder(draft.getId(), 1, "Gan mật tụy lách thận bình thường", "BS.CKI Nguyễn Minh Khoa");
        assertEquals(vn.clinic.model.QueueStatus.RESULTS_READY, queueRepo.findById("q-cls-2").orElseThrow().getStatus());
        assertEquals("COMPLETED", afterSecond.getServices().get(0).getStatus());
        assertEquals("COMPLETED", afterSecond.getServices().get(1).getStatus());
    }
}
