package vn.clinic.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PrescriptionItem {
    private String drugId;       // ID thuốc trong kho (pharmacy_drugs._id) – để lập hóa đơn và trừ kho đúng mặt hàng
    private String code;         // Mã thuốc (trùng pharmacy_drugs.code và nút :Drug trên Neo4j)
    private String name;         // Tên thuốc biệt dược (vd: Amlor, Nexium)
    private String strength;     // Hàm lượng (vd: 5mg, 20mg)
    private String dosage;       // Cách dùng / Liều lượng (vd: 1 viên/ngày buổi sáng)
    private int quantity;        // Số lượng cấp
    private String unit;         // Đơn vị (Viên, Hộp, Vỉ)
    private String instructions; // Lời dặn uống thuốc

    /** Thuốc kê theo tên (chưa gắn mã kho) – dùng cho dữ liệu mẫu cũ. */
    public PrescriptionItem(String name, String strength, String dosage, int quantity, String unit, String instructions) {
        this(null, null, name, strength, dosage, quantity, unit, instructions);
    }
}
