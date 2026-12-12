package vn.clinic.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Dự báo số ngày tồn kho còn đủ dùng (Days of Supply) theo tốc độ xuất kho gần nhất. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockForecastDto {
    private String drugId;
    private String code;
    private String name;
    private String unit;
    private int stockQuantity;
    private int minAlertThreshold;
    private int exportedInWindow;
    private double avgDailyUsage;
    private double daysRemaining; // 999 nếu chưa có xuất kho trong kỳ
    private String riskLevel;     // OUT_OF_STOCK | CRITICAL | WARNING | SAFE
}
