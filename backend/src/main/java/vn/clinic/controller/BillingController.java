package vn.clinic.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.clinic.dto.*;
import vn.clinic.model.PaymentStatus;
import vn.clinic.service.BillingService;

import java.util.List;

@RestController
@RequestMapping("/api/billing")
public class BillingController {

    private final BillingService billingService;

    public BillingController(BillingService billingService) {
        this.billingService = billingService;
    }

    // =========================================================================
    // Quản lý hóa đơn & Thu ngân
    // =========================================================================

    @GetMapping
    public ResponseEntity<ApiResponse<List<BillDto>>> getAllBills(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) PaymentStatus status) {
        if (vn.clinic.security.AccessChecks.isPatientCaller()) {
            throw new org.springframework.security.access.AccessDeniedException("Bệnh nhân chỉ được xem hóa đơn của mình.");
        }
        List<BillDto> list = billingService.getAllBills(search, status);
        return ResponseEntity.ok(ApiResponse.success(list, "Lấy danh sách hóa đơn viện phí thành công"));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<BillDto>> getBillById(@PathVariable String id) {
        BillDto bill = billingService.getBillById(id);
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(bill.getPatientId());
        return ResponseEntity.ok(ApiResponse.success(bill, "Lấy thông tin chi tiết hóa đơn thành công"));
    }

    @GetMapping("/code/{billCode}")
    public ResponseEntity<ApiResponse<BillDto>> getBillByCode(@PathVariable String billCode) {
        BillDto bill = billingService.getBillByCode(billCode);
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(bill.getPatientId());
        return ResponseEntity.ok(ApiResponse.success(bill, "Tra cứu hóa đơn theo mã thành công"));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<BillDto>> createBill(@Valid @RequestBody CreateBillRequest request) {
        BillDto created = billingService.createBill(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Lập hóa đơn viện phí thành công"));
    }

    @PostMapping("/{id}/pay-cash")
    public ResponseEntity<ApiResponse<BillDto>> processCashPayment(
            @PathVariable String id,
            @Valid @RequestBody ProcessPaymentRequest request) {
        requirePatientOwnsBill(id);
        BillDto paidBill = billingService.processCashPayment(id, request);
        return ResponseEntity.ok(ApiResponse.success(paidBill,
                "Thu tiền mặt thành công. Tự động kích hoạt trừ tồn kho thuốc"));
    }

    @PostMapping("/{id}/vnpay")
    public ResponseEntity<ApiResponse<VnPayUrlResponseDto>> createVnPayUrl(
            @PathVariable String id,
            jakarta.servlet.http.HttpServletRequest httpRequest) {
        requirePatientOwnsBill(id);
        VnPayUrlResponseDto res = billingService.createVnPayPaymentUrl(id, httpRequest.getRemoteAddr());
        return ResponseEntity.ok(ApiResponse.success(res, "Tạo liên kết thanh toán VNPay thành công"));
    }

    @PostMapping("/{id}/vietqr")
    public ResponseEntity<ApiResponse<VietQrResponseDto>> createVietQr(@PathVariable String id) {
        requirePatientOwnsBill(id);
        return ResponseEntity.ok(ApiResponse.success(billingService.createVietQr(id), "Tạo QR chuyển khoản Vietcombank thành công"));
    }

    @PostMapping("/{id}/vietqr/confirm")
    public ResponseEntity<ApiResponse<BillDto>> confirmVietQrPayment(
            @PathVariable String id, @RequestBody ConfirmVietQrRequest request) {
        requirePatientOwnsBill(id);
        return ResponseEntity.ok(ApiResponse.success(billingService.confirmVietQrPayment(id, request), "Đã xác nhận thanh toán VietQR"));
    }

    @PostMapping("/vnpay-simulator/sign")
    public ResponseEntity<ApiResponse<java.util.Map<String, String>>> signSimulatorCallback(
            @RequestBody java.util.Map<String, String> vnpParams) {
        String signedQuery = billingService.signSimulatorQuery(vnpParams);
        return ResponseEntity.ok(ApiResponse.success(
                java.util.Map.of("signedQuery", signedQuery), "Ký tham số VNPay simulator thành công"));
    }

    @PostMapping("/vnpay-return")
    public ResponseEntity<ApiResponse<BillDto>> handleVnPayReturn(
            @RequestBody java.util.Map<String, String> vnpParams) {
        BillDto paidBill = billingService.handleVnPayReturn(vnpParams);
        return ResponseEntity.ok(ApiResponse.success(paidBill,
                "Thanh toán VNPay thành công. Tự động kích hoạt trừ tồn kho thuốc"));
    }

    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<BillingSummaryDto>> getBillingSummary() {
        BillingSummaryDto summary = billingService.getBillingSummary();
        return ResponseEntity.ok(ApiResponse.success(summary, "Lấy thống kê sổ thu ngân viện phí thành công"));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<BillDto>> cancelBill(
            @PathVariable String id,
            @RequestParam(required = false) String reason) {
        requirePatientOwnsBill(id);
        BillDto cancelled = billingService.cancelBill(id, reason);
        return ResponseEntity.ok(ApiResponse.success(cancelled, "Hủy hóa đơn viện phí thành công"));
    }

    // =========================================================================
    // Bệnh nhân theo dõi hóa đơn cá nhân
    // =========================================================================

    @GetMapping("/patient/{patientId}")
    public ResponseEntity<ApiResponse<List<BillDto>>> getBillsByPatientId(@PathVariable String patientId) {
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(patientId);
        List<BillDto> patientBills = billingService.getBillsByPatientId(patientId);
        return ResponseEntity.ok(ApiResponse.success(patientBills, "Lấy danh sách hóa đơn của bệnh nhân thành công"));
    }

    private void requirePatientOwnsBill(String id) {
        if (vn.clinic.security.AccessChecks.isPatientCaller()) {
            BillDto bill = billingService.getBillById(id);
            vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(bill.getPatientId());
        }
    }
}
