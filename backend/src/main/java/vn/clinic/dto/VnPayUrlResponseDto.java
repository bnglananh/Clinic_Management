package vn.clinic.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VnPayUrlResponseDto {
    private String billId;
    private String billCode;
    private double totalAmount;
    private String txnRef;
    private String paymentUrl;
    private String mode; // simulator | sandbox
    private String message;
}
