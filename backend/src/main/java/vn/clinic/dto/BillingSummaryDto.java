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
public class BillingSummaryDto {
    private BigDecimal paidTodayTotal;   // Tổng doanh thu đã thu trong ngày
    private long pendingCount;           // Số lượng hóa đơn đang chờ thanh toán
    private long paidCount;              // Số lượng hóa đơn đã hoàn tất thanh toán
    private double vnpayPercentage;      // Tỷ lệ thanh toán không dùng tiền mặt (VNPay) %
    private BigDecimal totalOutstanding; // Tổng số tiền còn phải thu
}
