package vn.clinic.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import vn.clinic.audit.Audited;
import vn.clinic.dto.PatientDto;
import vn.clinic.exception.BusinessRuleException;
import vn.clinic.exception.ResourceNotFoundException;
import vn.clinic.model.AccountStatus;
import vn.clinic.model.PatientProfile;
import vn.clinic.repository.PatientProfileRepository;
import vn.clinic.security.Passwords;
import vn.clinic.store.LoginAttemptStore;
import vn.clinic.store.TokenBlacklist;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDate;

/** Quản trị tài khoản cổng bệnh nhân: khóa / mở khóa và cấp lại mật khẩu tạm (ghi MongoDB {@code patients}). */
@Slf4j
@Service
public class PatientAccountService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final PatientProfileRepository repository;
    private final LoginAttemptStore loginAttempts;
    private TokenBlacklist tokenBlacklist;

    public PatientAccountService(PatientProfileRepository repository, LoginAttemptStore loginAttempts) {
        this.repository = repository;
        this.loginAttempts = loginAttempts;
    }

    @Autowired(required = false)
    public void setTokenBlacklist(TokenBlacklist tokenBlacklist) {
        this.tokenBlacklist = tokenBlacklist;
    }

    @Audited(entity = "ACCOUNT", action = "UPDATE_STATUS", id = "id", summary = "Khóa / mở khóa tài khoản bệnh nhân")
    public PatientDto toggleStatus(String id) {
        PatientProfile p = find(id);
        AccountStatus next = p.getStatus() == AccountStatus.LOCKED ? AccountStatus.ACTIVE : AccountStatus.LOCKED;
        p.setStatus(next);
        if (next == AccountStatus.ACTIVE) {
            loginAttempts.reset(p.getId()); // mở khóa cũng xóa khóa tạm do đăng nhập sai (BR-30)
        } else if (next == AccountStatus.LOCKED && tokenBlacklist != null) {
            tokenBlacklist.revokeAllForUser(p.getId(), Duration.ofHours(8));
            log.info("Revoked all active JWT sessions for locked patient account: id={}", p.getId());
        }
        p.setUpdatedAt(LocalDate.now().toString());
        PatientDto saved = PatientDto.fromEntity(repository.save(p));
        log.info("Patient account {} -> {}", id, next);
        return saved;
    }

    /** Sinh mật khẩu tạm, lưu bản băm BCrypt; trả mật khẩu gốc một lần để quản trị viên chuyển cho bệnh nhân. */
    @Audited(entity = "ACCOUNT", action = "RESET_PASSWORD", id = "id", summary = "Cấp lại mật khẩu tạm cho bệnh nhân")
    public String resetPassword(String id) {
        PatientProfile p = find(id);
        if (p.getUsername() == null || p.getUsername().isBlank()) {
            throw new BusinessRuleException("Hồ sơ này chưa có tài khoản đăng nhập cổng bệnh nhân.");
        }
        String temp = "SmartClinic@" + (1000 + RANDOM.nextInt(9000));
        p.setPassword(Passwords.hash(temp));
        p.setUpdatedAt(LocalDate.now().toString());
        repository.save(p);
        loginAttempts.reset(p.getId());
        log.info("Reset password for patient account: id={}", id);
        return temp;
    }

    private PatientProfile find(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bệnh nhân có mã: " + id));
    }
}
