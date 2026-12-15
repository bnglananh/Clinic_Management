package vn.clinic.controller;

import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.clinic.dto.ApiResponse;
import vn.clinic.dto.CreateMedicalRecordRequest;
import vn.clinic.dto.MedicalRecordDto;
import vn.clinic.model.Icd10Code;
import vn.clinic.repository.Icd10Repository;
import vn.clinic.service.MedicalRecordService;

import java.util.List;

@RestController
@RequestMapping("/api/records")
public class MedicalRecordController {

    private final MedicalRecordService medicalRecordService;
    private final Icd10Repository icd10Repository;

    public MedicalRecordController(MedicalRecordService medicalRecordService) {
        this(medicalRecordService, null);
    }

    @Autowired
    public MedicalRecordController(MedicalRecordService medicalRecordService, Icd10Repository icd10Repository) {
        this.medicalRecordService = medicalRecordService;
        this.icd10Repository = icd10Repository;
    }

    /** Danh mục mã bệnh quốc tế ICD-10 lấy từ MongoDB (collection icd10_codes). */
    @GetMapping("/icd10")
    public ResponseEntity<ApiResponse<List<Icd10Code>>> getIcd10Codes(
            @RequestParam(required = false) String q) {
        List<Icd10Code> list = icd10Repository == null ? List.of()
                : (q == null || q.isBlank() ? icd10Repository.findAll() : icd10Repository.search(q));
        return ResponseEntity.ok(ApiResponse.success(list, "Lấy danh mục mã bệnh ICD-10 thành công"));
    }

    // =========================================================================
    // Tra cứu lịch sử khám bệnh
    // =========================================================================

    @GetMapping("/patient/{patientId}")
    public ResponseEntity<ApiResponse<List<MedicalRecordDto>>> getPatientRecords(
            @PathVariable String patientId,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String department,
            @RequestParam(required = false) Integer year) {
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(patientId);
        List<MedicalRecordDto> list = medicalRecordService.getPatientRecords(patientId, keyword, department, year);
        return ResponseEntity.ok(ApiResponse.success(list, "Lấy lịch sử khám bệnh thành công"));
    }

    // =========================================================================
    // Tra cứu chi tiết hồ sơ khám
    // =========================================================================

    /** Lịch sử bệnh án đã ký của bác sĩ đang đăng nhập (họ tên lấy từ JWT). */
    @GetMapping("/doctor/me")
    public ResponseEntity<ApiResponse<List<MedicalRecordDto>>> getMyRecords(
            org.springframework.security.core.Authentication auth) {
        String fullName = null;
        if (auth != null && auth.getPrincipal() instanceof org.springframework.security.oauth2.jwt.Jwt jwt) {
            fullName = jwt.getClaimAsString("name");
        }
        List<MedicalRecordDto> list = medicalRecordService.getLockedRecordsByDoctor(fullName);
        return ResponseEntity.ok(ApiResponse.success(list, "Lấy lịch sử bệnh án của bác sĩ thành công"));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<MedicalRecordDto>> getRecordById(@PathVariable String id) {
        MedicalRecordDto record = medicalRecordService.getRecordById(id);
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(record.getPatientId());
        return ResponseEntity.ok(ApiResponse.success(record, "Lấy chi tiết hồ sơ bệnh án thành công"));
    }

    @GetMapping("/code/{visitCode}")
    public ResponseEntity<ApiResponse<MedicalRecordDto>> getRecordByVisitCode(@PathVariable String visitCode) {
        MedicalRecordDto record = medicalRecordService.getRecordByVisitCode(visitCode);
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(record.getPatientId());
        return ResponseEntity.ok(ApiResponse.success(record, "Tra cứu hồ sơ bệnh án theo mã lượt khám thành công"));
    }

    @GetMapping("/visit/{visitId}")
    public ResponseEntity<ApiResponse<MedicalRecordDto>> getRecordByVisitId(@PathVariable String visitId) {
        MedicalRecordDto record = medicalRecordService.getRecordByVisitId(visitId);
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(record.getPatientId());
        return ResponseEntity.ok(ApiResponse.success(record, "Tra cứu hồ sơ bệnh án theo lượt khám thành công"));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<MedicalRecordDto>> createRecord(
            @Valid @RequestBody CreateMedicalRecordRequest request) {
        MedicalRecordDto created = medicalRecordService.createRecord(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Lưu hồ sơ bệnh án thành công"));
    }

    @PatchMapping("/{id}/lock")
    public ResponseEntity<ApiResponse<MedicalRecordDto>> lockRecord(@PathVariable String id) {
        MedicalRecordDto locked = medicalRecordService.lockRecord(id);
        return ResponseEntity.ok(ApiResponse.success(locked, "Khóa hồ sơ bệnh án thành công"));
    }

    @GetMapping("/patient/{patientId}/vitals-history")
    public ResponseEntity<ApiResponse<List<vn.clinic.dto.VitalSignsPointDto>>> getVitalSignsHistory(
            @PathVariable String patientId,
            @RequestParam(defaultValue = "20") int limit) {
        vn.clinic.security.AccessChecks.requirePatientSelfOrStaff(patientId);
        return ResponseEntity.ok(ApiResponse.success(
                medicalRecordService.getVitalSignsHistory(patientId, limit),
                "Lấy lịch sử sinh hiệu thành công"));
    }

    /** Danh sách bệnh nhân được bác sĩ chuyển sang các phòng cận lâm sàng (thuộc role DOCTOR). */
    @GetMapping("/clinical-orders")
    public ResponseEntity<ApiResponse<List<vn.clinic.dto.ClinicalRoomOrderDto>>> getClinicalOrders(
            @RequestParam(required = false) String roomName,
            @RequestParam(defaultValue = "PENDING") String status) {
        return ResponseEntity.ok(ApiResponse.success(
                medicalRecordService.getClinicalOrdersByRoom(roomName, status),
                "Lấy danh sách tiếp nhận cận lâm sàng thành công"));
    }

    /** Phòng tiếp nhận cận lâm sàng nhập & trả kết quả về cho bác sĩ chỉ định. */
    @PatchMapping("/{id}/services/{index}/result")
    public ResponseEntity<ApiResponse<MedicalRecordDto>> completeClinicalOrder(
            @PathVariable String id,
            @PathVariable int index,
            @RequestBody java.util.Map<String, String> body,
            org.springframework.security.core.Authentication auth) {
        String performer = body != null ? body.get("performedBy") : null;
        if ((performer == null || performer.isBlank()) && auth != null
                && auth.getPrincipal() instanceof org.springframework.security.oauth2.jwt.Jwt jwt) {
            performer = jwt.getClaimAsString("name");
        }
        String resultText = body != null ? body.get("result") : "";
        MedicalRecordDto updated = medicalRecordService.completeClinicalOrder(id, index, resultText, performer);
        return ResponseEntity.ok(ApiResponse.success(updated, "Đã trả kết quả cận lâm sàng về phòng khám"));
    }
}
