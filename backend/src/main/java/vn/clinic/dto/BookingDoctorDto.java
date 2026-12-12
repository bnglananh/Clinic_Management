package vn.clinic.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

/** Thông tin bác sĩ khám lâm sàng phục vụ đặt lịch trực tuyến & trang công khai (lấy từ MongoDB). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BookingDoctorDto {
    private String id;
    private String fullName;
    private String title;
    private String department;
    private String roomName;
    private BigDecimal basePrice;
    private String serviceCode;
}
