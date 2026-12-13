package vn.clinic.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import vn.clinic.dto.*;
import vn.clinic.model.BillItemType;
import vn.clinic.model.PaymentMethod;
import vn.clinic.model.PaymentStatus;
import vn.clinic.service.BillingService;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BillingControllerTest {

    @Mock
    private BillingService billingService;

    private BillingController billingController;

    @BeforeEach
    void setUp() {
        billingController = new BillingController(billingService);
    }

    @Test
    @DisplayName("GET /api/billing: Lấy danh sách hóa đơn viện phí")
    void testGetAllBills() {
        BillDto b1 = BillDto.builder()
                .id("bill-001")
                .billCode("HD-2026-0041")
                .patientName("Đặng Kim Chi")
                .totalAmount(BigDecimal.valueOf(1020000))
                .paymentStatus(PaymentStatus.UNPAID)
                .build();

        when(billingService.getAllBills(null, null)).thenReturn(List.of(b1));

        ResponseEntity<ApiResponse<List<BillDto>>> response = billingController.getAllBills(null, null);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().isSuccess());
        assertEquals(1, response.getBody().getData().size());
        assertEquals("HD-2026-0041", response.getBody().getData().get(0).getBillCode());
    }

    @Test
    @DisplayName("POST /api/billing: Tạo hóa đơn mới thành công (UC013)")
    void testCreateBill() {
        CreateBillRequest req = CreateBillRequest.builder()
                .visitId("vis-001")
                .patientId("p-001")
                .items(List.of(CreateBillRequest.CreateBillItemRequest.builder()
                        .type(BillItemType.CONSULTATION)
                        .name("Khám Nội")
                        .quantity(1)
                        .unitPrice(BigDecimal.valueOf(200000))
                        .unit("Lượt")
                        .build()))
                .build();

        BillDto created = BillDto.builder()
                .id("bill-new")
                .billCode("HD-2026-0045")
                .totalAmount(BigDecimal.valueOf(200000))
                .paymentStatus(PaymentStatus.UNPAID)
                .build();

        when(billingService.createBill(any())).thenReturn(created);

        ResponseEntity<ApiResponse<BillDto>> response = billingController.createBill(req);

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().isSuccess());
        assertEquals("HD-2026-0045", response.getBody().getData().getBillCode());
    }

    @Test
    @DisplayName("POST /api/billing/{id}/pay-cash: Thu tiền mặt thành công (UC013 & UC021)")
    void testProcessCashPayment() {
        ProcessPaymentRequest payReq = ProcessPaymentRequest.builder()
                .paymentMethod(PaymentMethod.CASH)
                .cashReceived(BigDecimal.valueOf(1100000))
                .cashierName("Lê Thu Ngân")
                .build();

        BillDto paid = BillDto.builder()
                .id("bill-001")
                .billCode("HD-2026-0041")
                .paymentStatus(PaymentStatus.PAID)
                .paymentMethod(PaymentMethod.CASH)
                .cashReceived(BigDecimal.valueOf(1100000))
                .cashChange(BigDecimal.valueOf(80000))
                .stockDeducted(true)
                .build();

        when(billingService.processCashPayment(eq("bill-001"), any())).thenReturn(paid);

        ResponseEntity<ApiResponse<BillDto>> response = billingController.processCashPayment("bill-001", payReq);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().isSuccess());
        assertEquals(PaymentStatus.PAID, response.getBody().getData().getPaymentStatus());
        assertEquals(0, BigDecimal.valueOf(80000).compareTo(response.getBody().getData().getCashChange()));
        assertTrue(response.getBody().getData().isStockDeducted());
    }

    @Test
    @DisplayName("POST /api/billing/{id}/vnpay: Tạo liên kết thanh toán VNPay thành công (UC013)")
    void testCreateVnPayUrl() {
        VnPayUrlResponseDto res = VnPayUrlResponseDto.builder()
                .billId("bill-001")
                .billCode("HD-2026-0041")
                .totalAmount(BigDecimal.valueOf(1020000))
                .txnRef("HD-2026-0041")
                .paymentUrl("http://localhost:4200/payment/vnpay-simulator?vnp_TxnRef=HD-2026-0041")
                .mode("simulator")
                .build();

        when(billingService.createVnPayPaymentUrl(eq("bill-001"), any())).thenReturn(res);

        jakarta.servlet.http.HttpServletRequest mockReq = org.mockito.Mockito.mock(jakarta.servlet.http.HttpServletRequest.class);
        when(mockReq.getRemoteAddr()).thenReturn("127.0.0.1");

        ResponseEntity<ApiResponse<VnPayUrlResponseDto>> response = billingController.createVnPayUrl("bill-001", mockReq);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().isSuccess());
        assertNotNull(response.getBody().getData().getPaymentUrl());
    }

    @Test
    @DisplayName("POST /api/billing/{id}/vietqr: tạo QR VietQR cho hóa đơn")
    void testCreateVietQr() {
        when(billingService.createVietQr("bill-001")).thenReturn(VietQrResponseDto.builder()
                .billId("bill-001").billCode("HD-2026-0041").bankCode("VCB")
                .accountNumber("1040394574").qrImageUrl("https://img.vietqr.io/image/VCB-1040394574-compact2.png")
                .build());
        ResponseEntity<ApiResponse<VietQrResponseDto>> response = billingController.createVietQr("bill-001");
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("1040394574", response.getBody().getData().getAccountNumber());
    }

    @Test
    @DisplayName("POST /api/billing/vnpay-return: Xử lý kết quả trả về từ cổng VNPay (UC013 & UC021)")
    void testHandleVnPayReturn() {
        java.util.Map<String, String> vnpParams = java.util.Map.of(
                "vnp_TxnRef", "HD-2026-0041",
                "vnp_ResponseCode", "00",
                "vnp_TransactionNo", "14689999",
                "vnp_BankCode", "NCB"
        );

        BillDto confirmed = BillDto.builder()
                .id("bill-001")
                .billCode("HD-2026-0041")
                .paymentStatus(PaymentStatus.PAID)
                .paymentMethod(PaymentMethod.VNPAY)
                .vnpayTransactionNo("14689999")
                .vnpayBankCode("NCB")
                .stockDeducted(true)
                .build();

        when(billingService.handleVnPayReturn(any())).thenReturn(confirmed);

        ResponseEntity<ApiResponse<BillDto>> response = billingController.handleVnPayReturn(vnpParams);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().isSuccess());
        assertEquals(PaymentStatus.PAID, response.getBody().getData().getPaymentStatus());
        assertEquals("14689999", response.getBody().getData().getVnpayTransactionNo());
        assertTrue(response.getBody().getData().isStockDeducted());
    }

    @Test
    @DisplayName("GET /api/billing/patient/{patientId}: Bệnh nhân theo dõi hóa đơn cá nhân (UC07)")
    void testGetBillsByPatientId() {
        BillDto b = BillDto.builder()
                .id("bill-001")
                .patientId("p-004")
                .billCode("HD-2026-0041")
                .totalAmount(BigDecimal.valueOf(1020000))
                .build();

        when(billingService.getBillsByPatientId("p-004")).thenReturn(List.of(b));

        ResponseEntity<ApiResponse<List<BillDto>>> response = billingController.getBillsByPatientId("p-004");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().isSuccess());
        assertEquals(1, response.getBody().getData().size());
        assertEquals("p-004", response.getBody().getData().get(0).getPatientId());
    }

    @Test
    @DisplayName("GET /api/billing/summary: Thống kê thu ngân viện phí")
    void testGetBillingSummary() {
        BillingSummaryDto summary = BillingSummaryDto.builder()
                .paidTodayTotal(BigDecimal.valueOf(1520000))
                .pendingCount(1)
                .paidCount(2)
                .vnpayPercentage(50.0)
                .build();

        when(billingService.getBillingSummary()).thenReturn(summary);

        ResponseEntity<ApiResponse<BillingSummaryDto>> response = billingController.getBillingSummary();

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().isSuccess());
        assertEquals(0, BigDecimal.valueOf(1520000).compareTo(response.getBody().getData().getPaidTodayTotal()));
    }
}
