package vn.clinic.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateAppointmentRequest {
    private String patientId;
    private String patientCode;

    @NotBlank(message = "Họ tên bệnh nhân không được để trống")
    private String patientName;

    @NotBlank(message = "Số điện thoại không được để trống")
    private String phone;

    @NotBlank(message = "Chuyên khoa khám không được để trống")
    private String department;

    @NotBlank(message = "Mã bác sĩ không được để trống")
    private String doctorId;

    private String doctorName;

    @NotBlank(message = "Ngày khám không được để trống")
    private String appointmentDate;

    @NotBlank(message = "Khung giờ khám không được để trống")
    @jakarta.validation.constraints.Pattern(regexp = "^([01][0-9]|2[0-3]):[0-5][0-9]( - ([01][0-9]|2[0-3]):[0-5][0-9])?$", message = "Khung giờ phải có dạng HH:mm hoặc HH:mm - HH:mm")
    private String timeSlot;

    @NotBlank(message = "Lý do khám không được để trống")
    private String reasonForVisit;

    private String notes;
}
