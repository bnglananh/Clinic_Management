package vn.clinic.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import vn.clinic.model.PaymentMethod;
import vn.clinic.model.PaymentStatus;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BillDto {
    private String id;
    private String billCode;
    private String visitId;
    private String recordId;
    private String ticketNumber;
    private String patientId;
    private String patientCode;
    private String patientName;
    private String phone;
    private String roomName;
    private String doctorName;

    private List<BillItemDto> items;

    private BigDecimal consultationFee;
    private BigDecimal serviceFee;
    private BigDecimal medicineFee;
    private BigDecimal discountAmount;
    private BigDecimal totalAmount;

    private PaymentMethod paymentMethod;
    private PaymentStatus paymentStatus;

    private BigDecimal cashReceived;
    private BigDecimal cashChange;
    private String vnpayTransactionNo;
    private String vnpayBankCode;
    private String vnpayPayUrl;

    private String paidAt;
    private String cashierName;
    private String notes;

    private boolean stockDeducted;

    private String createdAt;
    private String updatedAt;
}
