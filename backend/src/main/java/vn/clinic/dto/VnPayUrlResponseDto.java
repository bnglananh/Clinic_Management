package vn.clinic.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VnPayUrlResponseDto {
    private String billId;
    private String billCode;
    private BigDecimal totalAmount;
    private String txnRef;
    private String paymentUrl;
    private String mode; // simulator | sandbox
    private String message;
}
