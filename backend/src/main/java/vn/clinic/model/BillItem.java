package vn.clinic.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BillItem {
    private String id;
    private BillItemType type;
    private String name;
    private String unit;
    private int quantity;
    @Field(targetType = FieldType.DECIMAL128)
    private BigDecimal unitPrice;
    @Field(targetType = FieldType.DECIMAL128)
    private BigDecimal amount;
    private String drugId; // Tùy chọn: liên kết tới PharmacyDrug để trừ tồn kho khi là MEDICINE
}
