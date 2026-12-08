package vn.clinic.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import vn.clinic.model.BillItemType;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BillItemDto {
    private String id;
    private BillItemType type;
    private String name;
    private String unit;
    private int quantity;
    private BigDecimal unitPrice;
    private BigDecimal amount;
    private String drugId;
}
