package vn.clinic.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.clinic.dto.*;
import vn.clinic.exception.BusinessRuleException;
import vn.clinic.model.*;
import vn.clinic.repository.BillRepository;
import vn.clinic.repository.InMemoryBillRepository;
import vn.clinic.repository.PatientProfileRepository;
import vn.clinic.repository.PharmacyDrugRepository;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BillingServiceTest {

    private BillRepository billRepository;

    @Mock
    private PharmacyService pharmacyService;

    @Mock
    private PharmacyDrugRepository pharmacyDrugRepository;

    @Mock
    private PatientProfileRepository patientProfileRepository;

    @Mock
    private NotificationService notificationService;

    private BillingService billingService;

    @BeforeEach
    void setUp() {
        billRepository = new InMemoryBillRepository();
        ((InMemoryBillRepository) billRepository).init();

        billingService = new BillingServiceImpl(
                billRepository,
                pharmacyService,
                pharmacyDrugRepository,
                patientProfileRepository,
                notificationService
        );
    }

    @Test
    @DisplayName("UC013: Lập hóa đơn viện phí tự động tính tiền khám, dịch vụ, thuốc và tổng tiền")
    void testCreateBill_SuccessCalculatesAllFees() {
        List<CreateBillRequest.CreateBillItemRequest> items = new ArrayList<>();
        items.add(CreateBillRequest.CreateBillItemRequest.builder()
                .type(BillItemType.CONSULTATION)
                .name("Khám Nội Tim Mạch")
                .unit("Lượt")
                .quantity(1)
                .unitPrice(BigDecimal.valueOf(200000))
                .build());
        items.add(CreateBillRequest.CreateBillItemRequest.builder()
                .type(BillItemType.SERVICE)
                .name("Siêu âm ổ bụng")
                .unit("Lần")
                .quantity(1)
                .unitPrice(BigDecimal.valueOf(300000))
                .build());
        items.add(CreateBillRequest.CreateBillItemRequest.builder()
                .type(BillItemType.MEDICINE)
                .name("Panadol Extra")
                .unit("Vỉ")
                .quantity(2)
                .unitPrice(BigDecimal.valueOf(50000))
                .drugId("DRUG-02")
                .build());

        CreateBillRequest request = CreateBillRequest.builder()
                .visitId("vis-test-01")
                .ticketNumber("A-099")
                .patientId("p-001")
                .roomName("Phòng 101")
                .doctorName("TS.BS Trần Minh Hoàng")
                .items(items)
                .discountAmount(BigDecimal.valueOf(50000))
                .notes("Hóa đơn test")
                .build();

        BillDto created = billingService.createBill(request);

        assertNotNull(created);
        assertNotNull(created.getBillCode());
        assertEquals(0, BigDecimal.valueOf(200000).compareTo(created.getConsultationFee()));
        assertEquals(0, BigDecimal.valueOf(300000).compareTo(created.getServiceFee()));
        assertEquals(0, BigDecimal.valueOf(100000).compareTo(created.getMedicineFee()));
        assertEquals(0, BigDecimal.valueOf(50000).compareTo(created.getDiscountAmount()));
        // 200k + 300k + 100k - 50k = 550k
        assertEquals(0, BigDecimal.valueOf(550000).compareTo(created.getTotalAmount()));
        assertEquals(PaymentStatus.UNPAID, created.getPaymentStatus());
        assertFalse(created.isStockDeducted());
    }

    @Test
    @DisplayName("UC013: Thu tiền mặt tính đúng tiền thối và chuyển trạng thái PAID")
    void testProcessCashPayment_SuccessAndCalculatesChange() {
        ProcessPaymentRequest payReq = ProcessPaymentRequest.builder()
                .paymentMethod(PaymentMethod.CASH)
                .cashReceived(BigDecimal.valueOf(1100000)) // Tổng bill-001 là 1.020.000 ₫
                .cashierName("Lê Thu Ngân")
                .build();

        BillDto paidBill = billingService.processCashPayment("bill-001", payReq);

        assertNotNull(paidBill);
        assertEquals(PaymentStatus.PAID, paidBill.getPaymentStatus());
        assertEquals(PaymentMethod.CASH, paidBill.getPaymentMethod());
        assertEquals(0, BigDecimal.valueOf(1100000).compareTo(paidBill.getCashReceived()));
        assertEquals(0, BigDecimal.valueOf(80000).compareTo(paidBill.getCashChange())); // 1.100.000 - 1.020.000 = 80.000
        assertTrue(paidBill.isStockDeducted());
        verify(pharmacyService, times(1)).batchDeductStock(any());
    }

    @Test
    @DisplayName("UC013: Khách đưa thiếu tiền mặt phải ném BusinessRuleException")
    void testProcessCashPayment_InsufficientCashThrowsException() {
        ProcessPaymentRequest payReq = ProcessPaymentRequest.builder()
                .paymentMethod(PaymentMethod.CASH)
                .cashReceived(BigDecimal.valueOf(500000)) // Nhỏ hơn 1.020.000 ₫
                .build();

        assertThrows(BusinessRuleException.class, () -> billingService.processCashPayment("bill-001", payReq));
    }

    @Test
    @DisplayName("UC013: Khởi tạo liên kết thanh toán VNPay có chữ ký HMAC-SHA512")
    void testCreateVnPayPaymentUrl_Success() {
        VnPayUrlResponseDto res = billingService.createVnPayPaymentUrl("bill-001", "127.0.0.1");

        assertNotNull(res);
        assertEquals("bill-001", res.getBillId());
        assertEquals("HD-2026-0041", res.getBillCode());
        assertEquals(0, BigDecimal.valueOf(1020000).compareTo(res.getTotalAmount()));
        assertTrue(res.getPaymentUrl().contains("vnp_TxnRef=HD-2026-0041"));
        assertTrue(res.getPaymentUrl().contains("vnp_SecureHash="));

        BillDto updated = billingService.getBillById("bill-001");
        assertEquals(PaymentStatus.PENDING_CONFIRMATION, updated.getPaymentStatus());
    }

    @Test
    @DisplayName("Tạo QR VietQR đúng tài khoản, số tiền và mã hóa đơn")
    void testCreateVietQr() {
        VietQrResponseDto qr = billingService.createVietQr("bill-001");
        assertEquals("VCB", qr.getBankCode());
        assertEquals("1040394574", qr.getAccountNumber());
        assertEquals("HD-2026-0041", qr.getDescription());
        assertTrue(qr.getQrImageUrl().contains("amount=1020000"));
        assertTrue(qr.getQrImageUrl().contains("addInfo=HD-2026-0041"));
        assertEquals(PaymentStatus.PENDING_CONFIRMATION, billingService.getBillById("bill-001").getPaymentStatus());
        assertEquals(PaymentMethod.VIETQR, billingService.getBillById("bill-001").getPaymentMethod());
    }

    @Test
    @DisplayName("Thu ngân xác nhận VietQR sau đối soát và ghi phương thức thanh toán")
    void testConfirmVietQrPayment() {
        BillDto paid = billingService.confirmVietQrPayment("bill-001", ConfirmVietQrRequest.builder()
                .cashierName("Thu ngân test").vietQrReference("VCB123456").build());
        assertEquals(PaymentStatus.PAID, paid.getPaymentStatus());
        assertEquals(PaymentMethod.VIETQR, paid.getPaymentMethod());
        assertTrue(paid.isStockDeducted());
        verify(pharmacyService, times(1)).batchDeductStock(any());
    }

    @Test
    @DisplayName("UC013 & UC021: Xử lý kết quả trả về VNPay thành công (00) và trừ kho thuốc tự động")
    void testHandleVnPayReturn_SuccessAndTriggersStockDeduction() {
        java.util.Map<String, String> params = java.util.Map.of(
                "vnp_TxnRef", "HD-2026-0041",
                "vnp_ResponseCode", "00",
                "vnp_TransactionNo", "14689999",
                "vnp_BankCode", "NCB"
        );

        BillDto confirmed = billingService.handleVnPayReturn(params);

        assertEquals(PaymentStatus.PAID, confirmed.getPaymentStatus());
        assertEquals(PaymentMethod.VNPAY, confirmed.getPaymentMethod());
        assertEquals("14689999", confirmed.getVnpayTransactionNo());
        assertTrue(confirmed.isStockDeducted());
        verify(pharmacyService, times(1)).batchDeductStock(any());
    }

    @Test
    @DisplayName("UC021: Kho không đủ thuốc -> từ chối thu tiền VNPay, hóa đơn vẫn chưa thanh toán")
    void testPaymentRejectedWhenStockInsufficient() {
        doThrow(new BusinessRuleException("Không đủ thuốc 'Sintrom (Warfarin)' trong kho"))
                .when(pharmacyService).batchDeductStock(any());

        assertThrows(BusinessRuleException.class, () ->
                billingService.handleVnPayReturn(java.util.Map.of(
                        "vnp_TxnRef", "HD-2026-0041",
                        "vnp_ResponseCode", "00"
                )));

        Bill bill = billRepository.findById("bill-001").orElseThrow();
        assertNotEquals(PaymentStatus.PAID, bill.getPaymentStatus());
        assertFalse(bill.isStockDeducted());
    }

    @Test
    @DisplayName("UC021: Tránh trừ kho hai lần nếu hóa đơn đã được thanh toán trước đó")
    void testAvoidsDoubleDeduction() {
        // bill-002 đã là PAID và stockDeducted = true
        Bill bill002 = billRepository.findById("bill-002").orElseThrow();
        assertTrue(bill002.isStockDeducted());

        // Gọi lại callback VNPay trên hóa đơn đã PAID -> idempotent, không trừ kho lần 2
        BillDto res = billingService.handleVnPayReturn(java.util.Map.of(
                "vnp_TxnRef", "HD-2026-0040",
                "vnp_ResponseCode", "00"
        ));
        assertEquals(PaymentStatus.PAID, res.getPaymentStatus());
        verify(pharmacyService, never()).batchDeductStock(any());
    }

    @Test
    @DisplayName("UC07: Bệnh nhân xem danh sách hóa đơn viện phí cá nhân")
    void testGetBillsByPatientId_ReturnsPatientBills() {
        // bill-001 thuộc về p-004
        List<BillDto> patientBills = billingService.getBillsByPatientId("p-004");

        assertNotNull(patientBills);
        assertFalse(patientBills.isEmpty());
        assertEquals("p-004", patientBills.get(0).getPatientId());
        assertEquals("HD-2026-0041", patientBills.get(0).getBillCode());
    }

    @Test
    @DisplayName("UC013: Thống kê thu ngân viện phí (doanh thu, hóa đơn chờ/đã thanh toán, tỷ lệ VNPay)")
    void testGetBillingSummary() {
        BillingSummaryDto summary = billingService.getBillingSummary();

        assertNotNull(summary);
        assertTrue(summary.getPaidTodayTotal().compareTo(BigDecimal.ZERO) > 0); // 880k (bill-002) + 640k (bill-003) = 1.520.000 ₫
        assertEquals(1, summary.getPendingCount()); // bill-001 (UNPAID)
        assertEquals(2, summary.getPaidCount());    // bill-002, bill-003 (PAID)
        assertEquals(50.0, summary.getVnpayPercentage()); // 1/2 = 50%
    }
}
