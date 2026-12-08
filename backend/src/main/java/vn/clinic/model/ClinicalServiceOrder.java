package vn.clinic.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClinicalServiceOrder {
    private String category; // CẬN LÂM SÀNG, XÉT NGHIỆM, CHẨN ĐOÁN HÌNH ẢNH
    private String name;     // Tên dịch vụ kỹ thuật
    private String roomName; // Phòng tiếp nhận & thực hiện CLS (vd: Phòng Xét Nghiệm, Phòng Siêu Âm)
    private String result;   // Kết quả y khoa / kết luận
    private Double price;    // Giá dịch vụ
    private String status;   // COMPLETED / PENDING
    private String performedBy; // Bác sĩ / người thực hiện tại phòng CLS
    private String completedAt; // Thời điểm trả kết quả

    public ClinicalServiceOrder(String category, String name, String result, Double price, String status) {
        this.category = category;
        this.name = name;
        this.result = result;
        this.price = price;
        this.status = status;
    }
}
