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
public class RescheduleAppointmentRequest {
    @NotBlank(message = "Ngày khám mới không được để trống")
    private String newAppointmentDate;

    @NotBlank(message = "Khung giờ mới không được để trống")
    @jakarta.validation.constraints.Pattern(regexp = "^([01][0-9]|2[0-3]):[0-5][0-9]( - ([01][0-9]|2[0-3]):[0-5][0-9])?$", message = "Khung giờ phải có dạng HH:mm hoặc HH:mm - HH:mm")
    private String newTimeSlot;

    private String reason;
}
