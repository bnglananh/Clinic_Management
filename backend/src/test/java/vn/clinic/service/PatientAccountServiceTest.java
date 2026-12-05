package vn.clinic.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import vn.clinic.exception.ResourceNotFoundException;
import vn.clinic.model.AccountStatus;
import vn.clinic.repository.InMemoryPatientProfileRepository;
import vn.clinic.security.Passwords;
import vn.clinic.store.memory.InMemoryStores;

import static org.junit.jupiter.api.Assertions.*;

class PatientAccountServiceTest {

    private InMemoryPatientProfileRepository repo;
    private InMemoryStores.InMemoryLoginAttemptStore attempts;
    private PatientAccountService service;

    @BeforeEach
    void setUp() {
        repo = new InMemoryPatientProfileRepository();
        repo.initMockData();
        attempts = new InMemoryStores.InMemoryLoginAttemptStore();
        service = new PatientAccountService(repo, attempts);
    }

    @Test
    @DisplayName("Khóa rồi mở khóa tài khoản bệnh nhân; mở khóa xóa bộ đếm đăng nhập sai")
    void toggleStatus() {
        assertEquals("LOCKED", service.toggleStatus("usr-pat-01").getStatus());
        assertEquals(AccountStatus.LOCKED, repo.findById("usr-pat-01").orElseThrow().getStatus());

        attempts.recordFailure("usr-pat-01");
        assertEquals("ACTIVE", service.toggleStatus("usr-pat-01").getStatus());
        assertEquals(0, attempts.failedAttempts("usr-pat-01"));
    }

    @Test
    @DisplayName("Cấp lại mật khẩu tạm: lưu bản băm BCrypt khớp mật khẩu trả về")
    void resetPassword() {
        String temp = service.resetPassword("usr-pat-01");
        assertTrue(temp.matches("SmartClinic@[0-9]{4}"));
        String stored = repo.findById("usr-pat-01").orElseThrow().getPassword();
        assertTrue(Passwords.isBcrypt(stored));
        assertTrue(Passwords.matches(temp, stored));
    }

    @Test
    @DisplayName("Mã bệnh nhân không tồn tại -> 404")
    void unknownPatient() {
        assertThrows(ResourceNotFoundException.class, () -> service.toggleStatus("khong-co"));
    }
}
