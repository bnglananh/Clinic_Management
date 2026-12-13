package vn.clinic.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Trạng thái thực tế của một khung giờ khám 15 phút (1 bệnh nhân / 1 bác sĩ / 1 phòng). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TimeSlotAvailabilityDto {
    private String id;
    private String time;
    private String period;       // SÁNG | CHIỀU
    private String roomName;
    private int maxSeats;        // Luôn là 1
    private int availableSeats;  // 1 nếu còn trống, 0 nếu đã đặt hoặc đang bị người khác giữ chỗ
    private String status;       // AVAILABLE | BOOKED | LOCKED
    private String lockedBy;
}
