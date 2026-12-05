package vn.clinic.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.clinic.dto.ApiResponse;
import vn.clinic.dto.PatientDto;
import vn.clinic.service.PatientAccountService;

import java.util.Map;

/** Quản trị viên khóa tài khoản / cấp lại mật khẩu cổng bệnh nhân (đường dẫn /api/admin/** chỉ dành cho ADMIN). */
@RestController
@RequestMapping("/api/admin/patients")
public class AdminPatientAccountController {

    private final PatientAccountService service;

    public AdminPatientAccountController(PatientAccountService service) {
        this.service = service;
    }

    @PatchMapping("/{id}/toggle-status")
    public ResponseEntity<ApiResponse<PatientDto>> toggleStatus(@PathVariable String id) {
        PatientDto dto = service.toggleStatus(id);
        String msg = "LOCKED".equals(dto.getStatus()) ? "Đã khóa tài khoản bệnh nhân" : "Đã mở khóa tài khoản bệnh nhân";
        return ResponseEntity.ok(ApiResponse.success(dto, msg));
    }

    @PostMapping("/{id}/reset-password")
    public ResponseEntity<ApiResponse<Map<String, String>>> resetPassword(@PathVariable String id) {
        String temp = service.resetPassword(id);
        return ResponseEntity.ok(ApiResponse.success(Map.of("temporaryPassword", temp), "Đã cấp lại mật khẩu tạm"));
    }
}
