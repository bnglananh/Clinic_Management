package vn.clinic.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NearestSlotSuggestionDto {
    private String doctorId;
    private String doctorName;
    private String doctorTitle;
    private String department;
    private String roomName;
    private String appointmentDate;
    private String timeSlot;
    private String startTime;
}
