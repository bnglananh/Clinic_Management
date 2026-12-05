package vn.clinic.service;

import vn.clinic.dto.CreateMedicalRecordRequest;
import vn.clinic.dto.MedicalRecordDto;

import java.util.List;

public interface MedicalRecordService {

    List<MedicalRecordDto> getPatientRecords(String patientId, String keyword, String department, Integer year);

    MedicalRecordDto getRecordById(String id);

    /** Bệnh án đã ký của một bác sĩ (so khớp họ tên, bỏ qua học hàm), mới nhất trước. */
    List<MedicalRecordDto> getLockedRecordsByDoctor(String doctorFullName);

    MedicalRecordDto getRecordByVisitCode(String visitCode);

    MedicalRecordDto getRecordByVisitId(String visitId);

    MedicalRecordDto createRecord(CreateMedicalRecordRequest request);

    MedicalRecordDto lockRecord(String id);

    /** Lịch sử sinh hiệu theo thời gian (Cassandra patient_vital_signs), mới nhất trước. */
    java.util.List<vn.clinic.dto.VitalSignsPointDto> getVitalSignsHistory(String patientId, int limit);
}
