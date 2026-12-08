package vn.clinic.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Phiếu chỉ định dịch vụ cận lâm sàng tại phòng tiếp nhận CLS (thuộc phân hệ Bác sĩ). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClinicalRoomOrderDto {
    private String recordId;
    private String visitId;
    private String visitCode;
    private String ticketNumber;
    private String patientId;
    private String patientCode;
    private String patientName;
    private String patientGender;
    private String patientDob;
    private String orderingDoctorName;
    private String orderingRoomName;
    private int serviceIndex;
    private String category;
    private String serviceName;
    private String roomName;
    private String status; // PENDING | COMPLETED
    private String result;
    private String performedBy;
    private String completedAt;
    private String visitDate;
}
