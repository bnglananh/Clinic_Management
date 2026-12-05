package vn.clinic.security;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import vn.clinic.model.AccountStatus;
import vn.clinic.model.Permission;
import vn.clinic.model.StaffAccount;
import vn.clinic.model.UserRole;
import vn.clinic.repository.PatientProfileRepository;
import vn.clinic.repository.StaffAccountRepository;

import java.time.LocalDate;
import java.util.stream.Collectors;

/**
 * Khi khởi động:
 * <ol>
 *   <li>Chế độ {@code clinic.storage=nosql}: 4 tài khoản vai trò (admin / bacsi / letan / benhnhan) là bản ghi thật
 *       trong MongoDB ({@code staff_accounts}, {@code patients}) với mật khẩu đã băm BCrypt sẵn trong dữ liệu mẫu
 *       {@code database/mongodb/seed}; lớp này không tạo tài khoản, chỉ cảnh báo nếu thiếu.</li>
 *   <li>Chế độ {@code clinic.storage=memory} (dự phòng, không có CSDL): tạo 3 tài khoản nhân viên demo
 *       để trang đăng nhập dùng được.</li>
 *   <li>Băm BCrypt mọi mật khẩu còn lưu dạng chữ thường / hash giả, mặc định là "123456" (chỉ dùng cho demo).</li>
 * </ol>
 */
@Slf4j
@Component
@Order(10)
public class DemoAccountInitializer implements ApplicationRunner {

    static final String DEMO_PASSWORD = "123456";

    private final StaffAccountRepository staffRepository;
    private final PatientProfileRepository patientRepository;
    private final boolean inMemory;

    public DemoAccountInitializer(StaffAccountRepository staffRepository, PatientProfileRepository patientRepository,
                                  @Value("${clinic.storage:nosql}") String storage) {
        this.staffRepository = staffRepository;
        this.patientRepository = patientRepository;
        this.inMemory = "memory".equalsIgnoreCase(storage);
    }

    @Override
    public void run(ApplicationArguments args) {
        if (inMemory) {
            createMemoryDemoStaff();
        } else {
            for (String username : new String[]{"admin", "bacsi", "letan"}) {
                if (!staffRepository.existsByUsername(username)) {
                    log.warn("[Auth] Không có tài khoản '{}' trong MongoDB staff_accounts – hãy nạp lại dữ liệu mẫu database/mongodb/seed",
                            username);
                }
            }
        }

        int upgraded = 0;
        for (StaffAccount s : staffRepository.findAll()) {
            if (!Passwords.isBcrypt(s.getPassword())) {
                s.setPassword(Passwords.hash(DEMO_PASSWORD));
                staffRepository.save(s);
                upgraded++;
            }
        }
        for (var p : patientRepository.findAll()) {
            if (!Passwords.isBcrypt(p.getPassword())) {
                p.setPassword(Passwords.hash(DEMO_PASSWORD));
                patientRepository.save(p);
                upgraded++;
            }
        }
        if (upgraded > 0) {
            log.info("[Auth] Đã băm BCrypt {} mật khẩu mẫu (mật khẩu demo: {})", upgraded, DEMO_PASSWORD);
        }
    }

    /** Chỉ dùng ở chế độ bộ nhớ: dữ liệu mẫu trong RAM không có sẵn 3 tài khoản vai trò của trang đăng nhập. */
    private void createMemoryDemoStaff() {
        ensureStaff("usr-rec-01", "letan", "Nguyễn Thị Mai", UserRole.RECEPTIONIST,
                "letan@smartclinic.vn", "0903123456", "Trưởng nhóm Tiếp đón & Thu ngân", "Quầy Tiếp Đón & Thu Ngân");
        ensureStaff("usr-doc-01", "bacsi", "TS.BS Trần Minh Hoàng", UserRole.DOCTOR,
                "bacsi@smartclinic.vn", "0912345678", "Bác sĩ Chuyên khoa II - Trưởng khoa Tim mạch", "Khoa Tim Mạch");
        ensureStaff("usr-adm-01", "admin", "Lê Hoàng Sơn", UserRole.ADMIN,
                "admin@smartclinic.vn", "0988777666", "Giám đốc Vận hành - Quản trị hệ thống", "Ban Giám Đốc & CNTT");
    }

    private void ensureStaff(String id, String username, String fullName, UserRole role,
                             String email, String phone, String title, String department) {
        if (staffRepository.findById(id).isPresent() || staffRepository.existsByUsername(username)) return;
        staffRepository.save(StaffAccount.builder()
                .id(id).username(username).password(Passwords.hash(DEMO_PASSWORD))
                .fullName(fullName).email(email).phone(phone).role(role)
                .department(department).title(title).status(AccountStatus.ACTIVE)
                .permissions(Permission.getDefaultPermissions(role).stream().map(Enum::name).collect(Collectors.toSet()))
                .createdAt(LocalDate.now().toString()).updatedAt(LocalDate.now().toString())
                .build());
        log.info("[Auth] Tạo tài khoản demo {} ({}) cho chế độ bộ nhớ", username, role);
    }
}
