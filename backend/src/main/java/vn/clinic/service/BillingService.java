package vn.clinic.service;

import vn.clinic.dto.*;
import vn.clinic.model.PaymentStatus;

import java.util.List;
import java.util.Map;

public interface BillingService {

    List<BillDto> getAllBills(String search, PaymentStatus status);

    BillDto getBillById(String id);

    BillDto getBillByCode(String billCode);

    BillDto createBill(CreateBillRequest request);

    VnPayUrlResponseDto createVnPayPaymentUrl(String billId, String clientIp);

    VietQrResponseDto createVietQr(String billId);

    BillDto confirmVietQrPayment(String billId, ConfirmVietQrRequest request);

    default String signSimulatorQuery(Map<String, String> vnpParams) {
        return "";
    }

    BillDto processCashPayment(String billId, ProcessPaymentRequest request);

    BillDto handleVnPayReturn(Map<String, String> vnpParams);

    List<BillDto> getBillsByPatientId(String patientId);

    BillingSummaryDto getBillingSummary();

    BillDto cancelBill(String billId, String reason);
}
