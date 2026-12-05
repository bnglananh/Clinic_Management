package vn.clinic.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import vn.clinic.dto.LoginRequest;
import vn.clinic.dto.LoginResponse;
import vn.clinic.exception.BusinessRuleException;
import vn.clinic.repository.InMemoryPatientProfileRepository;
import vn.clinic.repository.InMemoryStaffAccountRepository;
import vn.clinic.service.StaffAccountServiceImpl;
import vn.clinic.store.LoginAttemptStore;
import vn.clinic.store.memory.InMemoryStores;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("BR-30: Khóa tạm tài khoản sau 5 lần đăng nhập sai liên tiếp")
class LoginLockoutTest {

    private LoginService loginService;
    private LoginAttemptStore attempts;
    private StaffAccountServiceImpl staffService;

    @BeforeEach
    void setUp() {
        InMemoryStaffAccountRepository staffRepo = new InMemoryStaffAccountRepository();
        staffRepo.initMockData();
        InMemoryPatientProfileRepository patientRepo = new InMemoryPatientProfileRepository();
        patientRepo.initMockData();
        attempts = new InMemoryStores.InMemoryLoginAttemptStore();
        byte[] secret = "test-secret-key-at-least-32-bytes-long!!".getBytes(StandardCharsets.UTF_8);
        loginService = new LoginService(staffRepo, patientRepo,
                new NimbusJwtEncoder(new ImmutableSecret<>(new SecretKeySpec(secret, "HmacSHA256"))),
                new InMemoryStores.InMemoryTokenBlacklist(), attempts, Duration.ofHours(8));
        staffService = new StaffAccountServiceImpl(staffRepo, attempts);
    }

    private LoginResponse login(String username, String password) {
        return loginService.login(LoginRequest.builder().username(username).password(password).build());
    }

    @Test
    @DisplayName("Sai 4 lần báo sai mật khẩu, lần thứ 5 bị khóa tạm; khi đang khóa thì mật khẩu đúng cũng bị từ chối")
    void lockAfterFiveFailures() {
        for (int i = 1; i <= 4; i++) {
            BusinessRuleException ex = assertThrows(BusinessRuleException.class, () -> login("benhnhan", "sai-mat-khau"));
            assertTrue(ex.getMessage().contains("không chính xác"));
        }
        BusinessRuleException fifth = assertThrows(BusinessRuleException.class, () -> login("benhnhan", "sai-mat-khau"));
        assertTrue(fifth.getMessage().contains("tạm khóa"));
        assertTrue(attempts.isLocked("usr-pat-01"));

        BusinessRuleException locked = assertThrows(BusinessRuleException.class, () -> login("benhnhan", "password123"));
        assertTrue(locked.getMessage().contains("tạm khóa"));
    }

    @Test
    @DisplayName("Đăng nhập đúng xóa bộ đếm, các lần sai trước đó không cộng dồn")
    void successfulLoginResetsCounter() {
        assertThrows(BusinessRuleException.class, () -> login("benhnhan", "sai"));
        assertThrows(BusinessRuleException.class, () -> login("benhnhan", "sai"));
        assertNotNull(login("benhnhan", "password123").getAccessToken());
        assertEquals(0, attempts.failedAttempts("usr-pat-01"));
    }

    @Test
    @DisplayName("Quản trị viên đặt lại mật khẩu thì tài khoản nhân viên được mở khóa tạm")
    void adminResetPasswordUnlocks() {
        staffService.resetPassword("STAFF-01", "MatKhauMoi@123");
        for (int i = 0; i < LoginAttemptStore.MAX_FAILED_ATTEMPTS; i++) {
            assertThrows(BusinessRuleException.class, () -> login("hoang.tran", "sai"));
        }
        assertTrue(attempts.isLocked("STAFF-01"));

        staffService.resetPassword("STAFF-01", "MatKhauMoi@456");
        assertFalse(attempts.isLocked("STAFF-01"));
        assertEquals("hoang.tran", login("hoang.tran", "MatKhauMoi@456").getUser().getUsername());
    }
}
