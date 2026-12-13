package vn.clinic.service;

import vn.clinic.audit.Audited;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import vn.clinic.dto.*;
import vn.clinic.exception.BusinessRuleException;
import vn.clinic.exception.ResourceNotFoundException;
import vn.clinic.model.*;
import vn.clinic.repository.BillRepository;
import vn.clinic.repository.PatientProfileRepository;
import vn.clinic.repository.PharmacyDrugRepository;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
public class BillingServiceImpl implements BillingService {

    private final BillRepository billRepository;
    private final PharmacyService pharmacyService;
    private final PharmacyDrugRepository pharmacyDrugRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final NotificationService notificationService;

    public BillingServiceImpl(
            BillRepository billRepository,
            PharmacyService pharmacyService,
            PharmacyDrugRepository pharmacyDrugRepository,
            PatientProfileRepository patientProfileRepository,
            NotificationService notificationService) {
        this.billRepository = billRepository;
        this.pharmacyService = pharmacyService;
        this.pharmacyDrugRepository = pharmacyDrugRepository;
        this.patientProfileRepository = patientProfileRepository;
        this.notificationService = notificationService;
    }

    @org.springframework.beans.factory.annotation.Value("${clinic.vnpay.mode:simulator}")
    private String vnpayMode = "simulator";

    @org.springframework.beans.factory.annotation.Value("${clinic.vnpay.tmn-code:SMARTCLINIC}")
    private String vnpayTmnCode = "SMARTCLINIC";

    @org.springframework.beans.factory.annotation.Value("${clinic.vnpay.hash-secret:SMARTCLINIC_VNPAY_DEMO_SECRET_KEY_2026}")
    private String vnpayHashSecret = "SMARTCLINIC_VNPAY_DEMO_SECRET_KEY_2026";

    @org.springframework.beans.factory.annotation.Value("${clinic.vnpay.pay-url:https://sandbox.vnpayment.vn/paymentv2/vpcpay.html}")
    private String vnpayPayUrl = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";

    @org.springframework.beans.factory.annotation.Value("${clinic.vnpay.simulator-url:http://localhost:4200/payment/vnpay-simulator}")
    private String vnpaySimulatorUrl = "http://localhost:4200/payment/vnpay-simulator";

    @org.springframework.beans.factory.annotation.Value("${clinic.vnpay.return-url:http://localhost:4200/payment/vnpay-return}")
    private String vnpayReturnUrl = "http://localhost:4200/payment/vnpay-return";

    @org.springframework.beans.factory.annotation.Value("${clinic.vietqr.bank-code:VCB}")
    private String vietQrBankCode = "VCB";

    @org.springframework.beans.factory.annotation.Value("${clinic.vietqr.account-number:1040394574}")
    private String vietQrAccountNumber = "1040394574";

    @Override
    public List<BillDto> getAllBills(String search, PaymentStatus status) {
        List<Bill> list = (status != null)
                ? billRepository.findByPaymentStatus(status)
                : billRepository.findAll();

        if (search != null && !search.isBlank()) {
            String lower = search.trim().toLowerCase();
            list = list.stream()
                    .filter(b -> (b.getBillCode() != null && b.getBillCode().toLowerCase().contains(lower))
                            || (b.getPatientName() != null && b.getPatientName().toLowerCase().contains(lower))
                            || (b.getPatientCode() != null && b.getPatientCode().toLowerCase().contains(lower))
                            || (b.getPhone() != null && b.getPhone().contains(lower))
                            || (b.getTicketNumber() != null && b.getTicketNumber().toLowerCase().contains(lower)))
                    .collect(Collectors.toList());
        }

        return list.stream().map(this::mapToDto).collect(Collectors.toList());
    }

    @Override
    public BillDto getBillById(String id) {
        Bill bill = billRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn với mã ID: " + id));
        return mapToDto(bill);
    }

    @Override
    public BillDto getBillByCode(String billCode) {
        Bill bill = billRepository.findByBillCode(billCode)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn với số hiệu: " + billCode));
        return mapToDto(bill);
    }

    @Audited(entity = "BILL", action = "CREATE", summary = "Lập hóa đơn viện phí")
    @Override
    public BillDto createBill(CreateBillRequest request) {
        String patientCode = "BN-" + (int)(Math.random() * 9000 + 1000);
        String patientName = "Bệnh nhân mới";
        String phone = "--";

        // Tra cứu thông tin bệnh nhân từ hồ sơ
        if (request.getPatientId() != null) {
            Optional<PatientProfile> patientOpt = patientProfileRepository.findById(request.getPatientId());
            if (patientOpt.isEmpty()) {
                patientOpt = patientProfileRepository.findByPatientCode(request.getPatientId());
            }
            if (patientOpt.isPresent()) {
                PatientProfile p = patientOpt.get();
                patientCode = p.getPatientCode();
                patientName = p.getFullName();
                phone = p.getPhone();
            }
        }

        // Tạo mã hóa đơn định dạng HD-2026-xxxx
        String billCode = generateNextBillCode();

        BigDecimal consultationFee = BigDecimal.ZERO;
        BigDecimal serviceFee = BigDecimal.ZERO;
        BigDecimal medicineFee = BigDecimal.ZERO;
        List<BillItem> billItems = new ArrayList<>();

        if (request.getItems() != null) {
            int itemIndex = 1;
            for (CreateBillRequest.CreateBillItemRequest itemReq : request.getItems()) {
                BigDecimal unitPrice = nz(itemReq.getUnitPrice());
                BigDecimal amount = unitPrice.multiply(BigDecimal.valueOf(itemReq.getQuantity()));
                if (itemReq.getType() == BillItemType.CONSULTATION) {
                    consultationFee = consultationFee.add(amount);
                } else if (itemReq.getType() == BillItemType.SERVICE) {
                    serviceFee = serviceFee.add(amount);
                } else if (itemReq.getType() == BillItemType.MEDICINE) {
                    medicineFee = medicineFee.add(amount);
                }

                billItems.add(BillItem.builder()
                        .id("bi-" + itemIndex++)
                        .type(itemReq.getType())
                        .name(itemReq.getName())
                        .unit(itemReq.getUnit())
                        .quantity(itemReq.getQuantity())
                        .unitPrice(unitPrice)
                        .amount(amount)
                        .drugId(itemReq.getDrugId())
                        .build());
            }
        }

        BigDecimal discount = nz(request.getDiscountAmount());
        BigDecimal gross = consultationFee.add(serviceFee).add(medicineFee).subtract(discount);
        BigDecimal totalAmount = gross.compareTo(BigDecimal.ZERO) < 0 ? BigDecimal.ZERO : gross;
        String nowStr = LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);

        Bill bill = Bill.builder()
                .id("bill-" + UUID.randomUUID().toString().substring(0, 8))
                .billCode(billCode)
                .visitId(request.getVisitId())
                .recordId(request.getRecordId())
                .ticketNumber(request.getTicketNumber() != null ? request.getTicketNumber() : "A-" + (int)(Math.random() * 90 + 10))
                .patientId(request.getPatientId())
                .patientCode(patientCode)
                .patientName(patientName)
                .phone(phone)
                .roomName(request.getRoomName() != null ? request.getRoomName() : "Phòng Khám Đa Khoa")
                .doctorName(request.getDoctorName() != null ? request.getDoctorName() : "Bác sĩ phụ trách")
                .items(billItems)
                .consultationFee(consultationFee)
                .serviceFee(serviceFee)
                .medicineFee(medicineFee)
                .discountAmount(discount)
                .totalAmount(totalAmount)
                .paymentStatus(PaymentStatus.UNPAID)
                .stockDeducted(false)
                .notes(request.getNotes())
                .createdAt(nowStr)
                .updatedAt(nowStr)
                .build();

        Bill saved = billRepository.save(bill);
        log.info("Tạo mới hóa đơn viện phí: {} cho bệnh nhân {} (Tổng tiền: {})",
                saved.getBillCode(), saved.getPatientName(), saved.getTotalAmount());
        return mapToDto(saved);
    }

    @Override
    public VnPayUrlResponseDto createVnPayPaymentUrl(String billId, String clientIp) {
        Bill bill = billRepository.findById(billId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn: " + billId));

        if (bill.getPaymentStatus() == PaymentStatus.PAID) {
            throw new BusinessRuleException("Hóa đơn " + bill.getBillCode() + " đã được thanh toán hoàn tất");
        }

        String txnRef = bill.getBillCode();
        long amountVnp = nz(bill.getTotalAmount()).multiply(BigDecimal.valueOf(100))
                .setScale(0, RoundingMode.HALF_UP).longValue();
        String createDate = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));
        String expireDate = LocalDateTime.now().plusMinutes(15).format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));

        Map<String, String> vnpParams = new HashMap<>();
        vnpParams.put("vnp_Version", "2.1.0");
        vnpParams.put("vnp_Command", "pay");
        vnpParams.put("vnp_TmnCode", vnpayTmnCode);
        vnpParams.put("vnp_Amount", String.valueOf(amountVnp));
        vnpParams.put("vnp_CurrCode", "VND");
        vnpParams.put("vnp_TxnRef", txnRef);
        vnpParams.put("vnp_OrderInfo", "Thanh toan vien phi " + bill.getBillCode());
        vnpParams.put("vnp_OrderType", "other");
        vnpParams.put("vnp_Locale", "vn");
        vnpParams.put("vnp_ReturnUrl", vnpayReturnUrl);
        vnpParams.put("vnp_IpAddr", (clientIp != null && !clientIp.isBlank()) ? clientIp : "127.0.0.1");
        vnpParams.put("vnp_CreateDate", createDate);
        vnpParams.put("vnp_ExpireDate", expireDate);

        String baseGateway = "sandbox".equalsIgnoreCase(vnpayMode) ? vnpayPayUrl : vnpaySimulatorUrl;
        String paymentUrl = baseGateway + "?" + VnPayHelper.buildSignedQuery(vnpParams, vnpayHashSecret);

        bill.setPaymentMethod(PaymentMethod.VNPAY);
        bill.setPaymentStatus(PaymentStatus.PENDING_CONFIRMATION);
        bill.setVnpayPayUrl(paymentUrl);
        bill.setUpdatedAt(LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        billRepository.save(bill);

        return VnPayUrlResponseDto.builder()
                .billId(bill.getId())
                .billCode(bill.getBillCode())
                .totalAmount(bill.getTotalAmount())
                .txnRef(txnRef)
                .paymentUrl(paymentUrl)
                .mode(vnpayMode)
                .message("Tạo liên kết thanh toán VNPay thành công")
                .build();
    }

    @Override
    public VietQrResponseDto createVietQr(String billId) {
        Bill bill = billRepository.findById(billId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn: " + billId));
        if (bill.getPaymentStatus() == PaymentStatus.PAID || bill.getPaymentStatus() == PaymentStatus.CANCELLED) {
            throw new BusinessRuleException("Hóa đơn không ở trạng thái chờ thanh toán");
        }
        String description = bill.getBillCode();
        String qrUrl = "https://img.vietqr.io/image/" + vietQrBankCode + "-" + vietQrAccountNumber
                + "-compact2.png?amount=" + nz(bill.getTotalAmount()).setScale(0, RoundingMode.HALF_UP).toPlainString()
                + "&addInfo=" + URLEncoder.encode(description, StandardCharsets.UTF_8);
        bill.setPaymentMethod(PaymentMethod.VIETQR);
        bill.setPaymentStatus(PaymentStatus.PENDING_CONFIRMATION);
        bill.setUpdatedAt(LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        billRepository.save(bill);
        return VietQrResponseDto.builder()
                .billId(bill.getId()).billCode(description)
                .amount(nz(bill.getTotalAmount()).doubleValue())
                .bankCode(vietQrBankCode).accountNumber(vietQrAccountNumber)
                .description(description).qrImageUrl(qrUrl).status(bill.getPaymentStatus().name()).build();
    }

    @Audited(entity = "BILL", action = "PAY_VIETQR", id = "billId", summary = "Xác nhận chuyển khoản VietQR")
    @Override
    public BillDto confirmVietQrPayment(String billId, ConfirmVietQrRequest request) {
        Bill bill = billRepository.findById(billId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn: " + billId));
        if (bill.getPaymentStatus() == PaymentStatus.PAID) return mapToDto(bill);
        if (bill.getPaymentStatus() == PaymentStatus.CANCELLED) throw new BusinessRuleException("Không thể thanh toán hóa đơn đã hủy");
        bill.setCashierName(request.getCashierName());
        deductMedicineStockIfEligible(bill);
        String now = LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        bill.setPaymentMethod(PaymentMethod.VIETQR);
        bill.setPaymentStatus(PaymentStatus.PAID);
        bill.setPaidAt(now);
        bill.setUpdatedAt(now);
        if (request.getNotes() != null && !request.getNotes().isBlank()) bill.setNotes(request.getNotes());
        if (request.getVietQrReference() != null && !request.getVietQrReference().isBlank()) {
            bill.setVnpayTransactionNo(request.getVietQrReference());
            bill.setVnpayBankCode(vietQrBankCode);
        }
        Bill saved = billRepository.save(bill);
        notifyPatientOnPaymentSuccess(saved);
        return mapToDto(saved);
    }

    @Audited(entity = "BILL", action = "PAY_CASH", id = "billId", summary = "Thu tiền mặt")
    @Override
    public BillDto processCashPayment(String billId, ProcessPaymentRequest request) {
        Bill bill = billRepository.findById(billId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn: " + billId));

        if (bill.getPaymentStatus() == PaymentStatus.PAID) {
            throw new BusinessRuleException("Hóa đơn " + bill.getBillCode() + " đã được thanh toán trước đó.");
        }

        BigDecimal total = nz(bill.getTotalAmount());
        if (request.getCashReceived() == null || request.getCashReceived().compareTo(total) < 0) {
            throw new BusinessRuleException(String.format("Số tiền khách đưa (%.0f ₫) không đủ để thanh toán tổng tiền hóa đơn (%.0f ₫)",
                    request.getCashReceived() != null ? request.getCashReceived() : BigDecimal.ZERO, total));
        }

        // Trừ kho trước khi ghi nhận thu tiền: thiếu thuốc thì từ chối, hóa đơn vẫn chưa thanh toán (all-or-nothing)
        if (request.getCashierName() != null) bill.setCashierName(request.getCashierName());
        deductMedicineStockIfEligible(bill);

        BigDecimal cashChange = request.getCashReceived().subtract(total);
        String nowStr = LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);

        bill.setPaymentMethod(PaymentMethod.CASH);
        bill.setPaymentStatus(PaymentStatus.PAID);
        bill.setCashReceived(request.getCashReceived());
        bill.setCashChange(cashChange);
        bill.setCashierName(request.getCashierName() != null ? request.getCashierName() : "Nguyễn Thị Mai");
        bill.setPaidAt(nowStr);
        bill.setUpdatedAt(nowStr);
        if (request.getNotes() != null) {
            bill.setNotes(request.getNotes());
        }

        Bill saved = billRepository.save(bill);
        notifyPatientOnPaymentSuccess(saved);

        log.info("Thu tiền mặt thành công hóa đơn {}: Thu={}, Thối={}", saved.getBillCode(), request.getCashReceived(), cashChange);
        return mapToDto(saved);
    }

    @Override
    public String signSimulatorQuery(Map<String, String> vnpParams) {
        if (!"simulator".equalsIgnoreCase(vnpayMode)) {
            throw new BusinessRuleException("Endpoint ký simulator chỉ hoạt động khi clinic.vnpay.mode=simulator.");
        }
        return VnPayHelper.buildSignedQuery(vnpParams, vnpayHashSecret);
    }

    @Audited(entity = "BILL", action = "PAY_VNPAY", summary = "Thanh toán qua cổng VNPay")
    @Override
    public BillDto handleVnPayReturn(Map<String, String> vnpParams) {
        if (vnpParams == null || vnpParams.isEmpty()) {
            throw new BusinessRuleException("Thiếu tham số phản hồi từ cổng thanh toán VNPay.");
        }

        boolean verifyHash = "sandbox".equalsIgnoreCase(vnpayMode)
                || (vnpParams.containsKey("vnp_SecureHash") && !vnpParams.get("vnp_SecureHash").isBlank());
        if (verifyHash && !VnPayHelper.verifySignature(vnpParams, vnpayHashSecret)) {
            throw new BusinessRuleException("Chữ ký bảo mật VNPay (vnp_SecureHash) không hợp lệ.");
        }

        String txnRef = vnpParams.get("vnp_TxnRef");
        String responseCode = vnpParams.getOrDefault("vnp_ResponseCode", "");
        String transactionNo = vnpParams.getOrDefault("vnp_TransactionNo", "VNP-" + (System.currentTimeMillis() % 100000000));
        String bankCode = vnpParams.getOrDefault("vnp_BankCode", "NCB");

        Bill bill = billRepository.findByBillCode(txnRef)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn có mã: " + txnRef));

        if (bill.getPaymentStatus() == PaymentStatus.PAID) {
            return mapToDto(bill);
        }

        if (!"00".equals(responseCode)) {
            bill.setPaymentStatus(PaymentStatus.UNPAID);
            bill.setUpdatedAt(LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
            billRepository.save(bill);
            throw new BusinessRuleException("Giao dịch VNPay không thành công hoặc đã bị hủy (Mã lỗi: " + responseCode + ").");
        }

        // Trừ kho trước khi xác nhận đã thu: thiếu thuốc thì từ chối
        deductMedicineStockIfEligible(bill);

        String nowStr = LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        bill.setPaymentMethod(PaymentMethod.VNPAY);
        bill.setPaymentStatus(PaymentStatus.PAID);
        bill.setVnpayTransactionNo(transactionNo);
        bill.setVnpayBankCode(bankCode);
        bill.setCashierName("Cổng VNPay (" + bankCode + ")");
        bill.setPaidAt(nowStr);
        bill.setUpdatedAt(nowStr);

        Bill saved = billRepository.save(bill);
        notifyPatientOnPaymentSuccess(saved);

        log.info("Thanh toán VNPay thành công hóa đơn {}: TxnNo={}, Bank={}", saved.getBillCode(), transactionNo, bankCode);
        return mapToDto(saved);
    }

    @Override
    public List<BillDto> getBillsByPatientId(String patientId) {
        List<Bill> list = billRepository.findByPatientId(patientId);
        // Nếu không tìm thấy theo patientId, thử tìm theo patientCode
        if (list.isEmpty()) {
            list = billRepository.findAll().stream()
                    .filter(b -> patientId.equalsIgnoreCase(b.getPatientCode()) || patientId.equalsIgnoreCase(b.getPatientId()))
                    .collect(Collectors.toList());
        }
        return list.stream().map(this::mapToDto).collect(Collectors.toList());
    }

    @Override
    public BillingSummaryDto getBillingSummary() {
        List<Bill> all = billRepository.findAll();
        BigDecimal paidTodayTotal = all.stream()
                .filter(b -> b.getPaymentStatus() == PaymentStatus.PAID)
                .map(b -> nz(b.getTotalAmount()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long pendingCount = all.stream()
                .filter(b -> b.getPaymentStatus() == PaymentStatus.UNPAID || b.getPaymentStatus() == PaymentStatus.PENDING_CONFIRMATION)
                .count();

        long paidCount = all.stream()
                .filter(b -> b.getPaymentStatus() == PaymentStatus.PAID)
                .count();

        long vnpayPaidCount = all.stream()
                .filter(b -> b.getPaymentStatus() == PaymentStatus.PAID && b.getPaymentMethod() == PaymentMethod.VNPAY)
                .count();

        double vnpayPercentage = (paidCount > 0) ? ((double) vnpayPaidCount / paidCount) * 100.0 : 0.0;

        BigDecimal totalOutstanding = all.stream()
                .filter(b -> b.getPaymentStatus() == PaymentStatus.UNPAID || b.getPaymentStatus() == PaymentStatus.PENDING_CONFIRMATION)
                .map(b -> nz(b.getTotalAmount()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return BillingSummaryDto.builder()
                .paidTodayTotal(paidTodayTotal)
                .pendingCount(pendingCount)
                .paidCount(paidCount)
                .vnpayPercentage(Math.round(vnpayPercentage * 10.0) / 10.0)
                .totalOutstanding(totalOutstanding)
                .build();
    }

    @Audited(entity = "BILL", action = "CANCEL", id = "billId", summary = "Hủy hóa đơn")
    @Override
    public BillDto cancelBill(String billId, String reason) {
        Bill bill = billRepository.findById(billId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn: " + billId));

        if (bill.getPaymentStatus() == PaymentStatus.PAID) {
            throw new BusinessRuleException("Không thể hủy hóa đơn đã thanh toán. Vui lòng lập biên bản hoàn phí.");
        }

        bill.setPaymentStatus(PaymentStatus.CANCELLED);
        bill.setNotes("Đã hủy hóa đơn: " + (reason != null ? reason : "Yêu cầu từ thu ngân"));
        bill.setUpdatedAt(LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        Bill saved = billRepository.save(bill);
        return mapToDto(saved);
    }

    // =========================================================================
    // Nghiệp vụ trừ kho thuốc tự động & phòng ngừa trừ kho 2 lần
    // =========================================================================

    private static BigDecimal nz(BigDecimal value) {
        return value != null ? value : BigDecimal.ZERO;
    }

    private void deductMedicineStockIfEligible(Bill bill) {
        // Kiểm tra cờ idempotency - Tránh trừ kho 2 lần
        if (bill.isStockDeducted()) {
            log.info("Hóa đơn {} đã được trừ kho thuốc trước đó. Bỏ qua để tránh trừ kho hai lần", bill.getBillCode());
            return;
        }

        List<StockDeductionItem> deductionItems = new ArrayList<>();
        if (bill.getItems() != null) {
            for (BillItem item : bill.getItems()) {
                if (item.getType() == BillItemType.MEDICINE) {
                    String drugId = item.getDrugId();
                    if (drugId == null || drugId.isBlank()) {
                        drugId = resolveDrugIdByName(item.getName());
                    }

                    if (drugId != null) {
                        deductionItems.add(StockDeductionItem.builder()
                                .drugId(drugId)
                                .quantity(item.getQuantity())
                                .build());
                    } else {
                        log.warn("Không tìm thấy thuốc tương ứng trong kho cho mục '{}'", item.getName());
                    }
                }
            }
        }

        if (!deductionItems.isEmpty()) {
            try {
                // batchDeductStock kiểm tra đủ tồn kho cho TẤT CẢ thuốc trước khi trừ (all-or-nothing)
                pharmacyService.batchDeductStock(BatchDeductStockRequest.builder()
                        .invoiceId(bill.getBillCode())
                        .items(deductionItems)
                        .performedBy(bill.getCashierName() != null ? bill.getCashierName() : "cashier")
                        .build());
                log.info("Đã trừ tồn kho tự động {} mặt hàng thuốc cho hóa đơn {}",
                        deductionItems.size(), bill.getBillCode());
            } catch (BusinessRuleException ex) {
                throw new BusinessRuleException(ex.getMessage()
                        + ". Hóa đơn " + bill.getBillCode() + " chưa được thu tiền – cần nhập bổ sung kho hoặc bác sĩ điều chỉnh đơn thuốc.");
            }
        }

        // Đánh dấu đã trừ kho hoàn tất
        bill.setStockDeducted(true);
    }

    private String resolveDrugIdByName(String medicineName) {
        if (medicineName == null) return null;
        String lower = medicineName.toLowerCase();
        for (PharmacyDrug d : pharmacyDrugRepository.findAll()) {
            if (lower.contains(d.getName().toLowerCase()) || d.getName().toLowerCase().contains(lower)) {
                return d.getId();
            }
        }
        return null;
    }

    private void notifyPatientOnPaymentSuccess(Bill bill) {
        try {
            notificationService.sendNotification(SendNotificationRequest.builder()
                    .userId(bill.getPatientId())
                    .title("Thanh toán viện phí thành công")
                    .content(String.format("Hóa đơn %s với tổng số tiền %s ₫ đã được thanh toán hoàn tất. Cảm ơn quý khách!",
                            bill.getBillCode(), new java.text.DecimalFormat("#,###").format(bill.getTotalAmount())))
                    .type(NotificationType.BILLING)
                    .referenceId(bill.getId())
                    .channel("IN_APP")
                    .build());
        } catch (Exception ex) {
            log.warn("Không thể gửi thông báo cho bệnh nhân {}: {}", bill.getPatientId(), ex.getMessage());
        }
    }

    private String generateNextBillCode() {
        int nextNum = 42;
        String candidate = String.format("HD-2026-%04d", nextNum);
        while (billRepository.findByBillCode(candidate).isPresent()) {
            nextNum++;
            candidate = String.format("HD-2026-%04d", nextNum);
        }
        return candidate;
    }

    private BillDto mapToDto(Bill b) {
        List<BillItemDto> itemDtos = (b.getItems() != null)
                ? b.getItems().stream()
                .map(i -> BillItemDto.builder()
                        .id(i.getId())
                        .type(i.getType())
                        .name(i.getName())
                        .unit(i.getUnit())
                        .quantity(i.getQuantity())
                        .unitPrice(i.getUnitPrice())
                        .amount(i.getAmount())
                        .drugId(i.getDrugId())
                        .build())
                .collect(Collectors.toList())
                : Collections.emptyList();

        return BillDto.builder()
                .id(b.getId())
                .billCode(b.getBillCode())
                .visitId(b.getVisitId())
                .recordId(b.getRecordId())
                .ticketNumber(b.getTicketNumber())
                .patientId(b.getPatientId())
                .patientCode(b.getPatientCode())
                .patientName(b.getPatientName())
                .phone(b.getPhone())
                .roomName(b.getRoomName())
                .doctorName(b.getDoctorName())
                .items(itemDtos)
                .consultationFee(b.getConsultationFee())
                .serviceFee(b.getServiceFee())
                .medicineFee(b.getMedicineFee())
                .discountAmount(b.getDiscountAmount())
                .totalAmount(b.getTotalAmount())
                .paymentMethod(b.getPaymentMethod())
                .paymentStatus(b.getPaymentStatus())
                .cashReceived(b.getCashReceived())
                .cashChange(b.getCashChange())
                .vnpayTransactionNo(b.getVnpayTransactionNo())
                .vnpayBankCode(b.getVnpayBankCode())
                .vnpayPayUrl(b.getVnpayPayUrl())
                .paidAt(b.getPaidAt())
                .cashierName(b.getCashierName())
                .notes(b.getNotes())
                .stockDeducted(b.isStockDeducted())
                .createdAt(b.getCreatedAt())
                .updatedAt(b.getUpdatedAt())
                .build();
    }
}
