package vn.clinic.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Hồ sơ bệnh án có lịch hẹn tái khám (followUpDays) nhưng bệnh nhân chưa đặt lịch hẹn mới. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FollowUpDueDto {
    private String recordId;
    private String visitCode;
    private String patientId;
    private String patientName;
    private String department;
    private String doctorName;
    private String visitDate;
    private int followUpDays;
    private String expectedFollowUpDate;
    private boolean alreadyReminded;
}
