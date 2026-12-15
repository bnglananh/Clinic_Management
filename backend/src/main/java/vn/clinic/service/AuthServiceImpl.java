package vn.clinic.service;

import vn.clinic.audit.Audited;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import vn.clinic.dto.ForgotPasswordRequest;
import vn.clinic.dto.OtpResponse;
import vn.clinic.dto.ResetPasswordWithOtpRequest;
import vn.clinic.dto.VerifyOtpRequest;
import vn.clinic.exception.BusinessRuleException;
import vn.clinic.exception.ResourceNotFoundException;
import vn.clinic.model.PatientProfile;
import vn.clinic.model.StaffAccount;
import vn.clinic.repository.PatientProfileRepository;
import vn.clinic.repository.StaffAccountRepository;
import vn.clinic.store.LoginAttemptStore;
import vn.clinic.store.OtpStore;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Optional;

@Slf4j
@Service
public class AuthServiceImpl implements AuthService {

    private static final long OTP_EXPIRY_SECONDS = 300; // 5 phút
    private static final int MAX_FAILED_ATTEMPTS = 3;

    private final PatientProfileRepository patientProfileRepository;
    private final StaffAccountRepository staffAccountRepository;
    private final EmailService emailService;
    private final OtpStore otpStore;
    private final LoginAttemptStore loginAttempts;
    private final boolean exposeDevOtp;
    private final SecureRandom secureRandom = new SecureRandom();

    /**
     * @param otpStore     nơi lưu OTP có thời hạn (Redis khi chạy thật)
     * @param exposeDevOtp true = trả mã OTP trong response để demo khi chưa cấu hình SMTP.
     *                     Mặc định false vì lộ OTP cho phép chiếm tài khoản chỉ bằng email.
     */
    public AuthServiceImpl(PatientProfileRepository patientProfileRepository,
                           StaffAccountRepository staffAccountRepository,
                           EmailService emailService,
                           OtpStore otpStore,
                           LoginAttemptStore loginAttempts,
                           @Value("${clinic.auth.expose-dev-otp:false}") boolean exposeDevOtp) {
        this.patientProfileRepository = patientProfileRepository;
        this.staffAccountRepository = staffAccountRepository;
        this.emailService = emailService;
        this.otpStore = otpStore;
        this.loginAttempts = loginAttempts;
        this.exposeDevOtp = exposeDevOtp;
    }

    @Override
    public OtpResponse requestForgotPasswordOtp(ForgotPasswordRequest request) {
        String identifier = request.getEmail().trim();
        String targetEmail;
        String fullName;

        // 1. Tìm kiếm trong hồ sơ Bệnh nhân
        Optional<PatientProfile> patientOpt = patientProfileRepository.findByEmail(identifier);
        if (patientOpt.isEmpty()) {
            patientOpt = patientProfileRepository.findByUsername(identifier);
        }
        if (patientOpt.isEmpty()) {
            patientOpt = patientProfileRepository.findByPhone(identifier);
        }

        if (patientOpt.isPresent()) {
            PatientProfile patient = patientOpt.get();
            targetEmail = patient.getEmail();
            fullName = patient.getFullName();
        } else {
            // 2. Tìm kiếm trong tài khoản Nhân viên Y tế
            Optional<StaffAccount> staffOpt = staffAccountRepository.findByEmail(identifier);
            if (staffOpt.isEmpty()) {
                staffOpt = staffAccountRepository.findByUsername(identifier);
            }
            if (staffOpt.isEmpty()) {
                staffOpt = staffAccountRepository.findByPhone(identifier);
            }

            if (staffOpt.isPresent()) {
                StaffAccount staff = staffOpt.get();
                targetEmail = staff.getEmail();
                fullName = staff.getFullName();
            } else {
                log.info("Yêu cầu khôi phục mật khẩu không khớp tài khoản nào");
                return OtpResponse.builder()
                        .expiresInSeconds(OTP_EXPIRY_SECONDS)
                        .message("Nếu tài khoản tồn tại, hướng dẫn khôi phục đã được gửi đến email đã đăng ký.")
                        .build();
            }
        }

        if (targetEmail == null || targetEmail.isBlank()) {
            return OtpResponse.builder()
                    .email(identifier)
                    .expiresInSeconds(OTP_EXPIRY_SECONDS)
                    .message("Nếu tài khoản tồn tại, hướng dẫn khôi phục đã được gửi đến email đã đăng ký.")
                    .build();
        }

        // Sinh mã OTP ngẫu nhiên 6 chữ số
        int randomCode = secureRandom.nextInt(900000) + 100000;
        String otpCode = String.valueOf(randomCode);

        // Lưu vào Redis với TTL – hết hạn sẽ tự biến mất
        otpStore.save(targetEmail, otpCode, Duration.ofSeconds(OTP_EXPIRY_SECONDS));

        // Gửi email
        emailService.sendOtpEmail(targetEmail, fullName, otpCode, OTP_EXPIRY_SECONDS / 60);

        log.info("Yêu cầu OTP quên mật khẩu đã được tiếp nhận");

        return OtpResponse.builder()
                .email(identifier)
                .expiresInSeconds(OTP_EXPIRY_SECONDS)
                .message("Nếu tài khoản tồn tại, hướng dẫn khôi phục đã được gửi đến email đã đăng ký.")
                .devOtp(exposeDevOtp ? otpCode : null)
                .build();
    }

    @Override
    public boolean verifyOtp(VerifyOtpRequest request) {
        String emailKey = resolveCanonicalEmail(request.getEmail());
        // Key Redis tự hết hạn sau 5 phút, nên "không tìm thấy" bao gồm cả trường hợp đã quá hạn
        OtpStore.OtpRecord entry = otpStore.find(emailKey)
                .orElseThrow(() -> new BusinessRuleException(
                        "Mã OTP không tồn tại hoặc đã hết hiệu lực (quá 5 phút). Vui lòng yêu cầu mã OTP mới."));

        if (!entry.code().equals(request.getOtp().trim())) {
            int failed = otpStore.incrementFailedAttempts(emailKey);
            if (failed >= MAX_FAILED_ATTEMPTS) {
                otpStore.delete(emailKey);
                throw new BusinessRuleException("Bạn đã nhập sai mã OTP 3 lần. Mã xác thực đã bị hủy.");
            }
            throw new BusinessRuleException("Mã OTP không chính xác. Bạn còn " + (MAX_FAILED_ATTEMPTS - failed) + " lần thử.");
        }

        return true;
    }

    @Audited(entity = "AUTH", action = "RESET_PASSWORD_OTP", id = "request.email", summary = "Đặt lại mật khẩu bằng OTP")
    @Override
    public void resetPasswordWithOtp(ResetPasswordWithOtpRequest request) {
        // Xác thực mã OTP trước
        verifyOtp(new VerifyOtpRequest(request.getEmail(), request.getOtp()));

        // Kiểm tra khớp mật khẩu
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new BusinessRuleException("Mật khẩu mới và xác nhận mật khẩu không trùng khớp.");
        }

        if (request.getNewPassword().length() < 8
                || !request.getNewPassword().matches("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).+$")) {
            throw new BusinessRuleException("Mật khẩu mới cần có ít nhất 8 ký tự gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.");
        }

        String targetEmail = resolveCanonicalEmail(request.getEmail());
        boolean updated = false;

        // Cập nhật cho Bệnh nhân nếu có
        Optional<PatientProfile> patientOpt = patientProfileRepository.findByEmail(targetEmail);
        if (patientOpt.isPresent()) {
            PatientProfile patient = patientOpt.get();
            patient.setPassword(vn.clinic.security.Passwords.hash(request.getNewPassword()));
            patient.setUpdatedAt(LocalDate.now().format(DateTimeFormatter.ISO_DATE));
            patientProfileRepository.save(patient);
            loginAttempts.reset(patient.getId()); // đặt lại mật khẩu bằng OTP cũng gỡ khóa tạm (BR-30)
            updated = true;
            log.info("Đặt lại mật khẩu thành công cho bệnh nhân: {}", patient.getUsername());
        }

        // Cập nhật cho Nhân viên y tế nếu có
        Optional<StaffAccount> staffOpt = staffAccountRepository.findByEmail(targetEmail);
        if (staffOpt.isPresent()) {
            StaffAccount staff = staffOpt.get();
            staff.setPassword(vn.clinic.security.Passwords.hash(request.getNewPassword()));
            staff.setUpdatedAt(LocalDate.now().format(DateTimeFormatter.ISO_DATE));
            staffAccountRepository.save(staff);
            loginAttempts.reset(staff.getId());
            updated = true;
            log.info("Đặt lại mật khẩu thành công cho nhân viên: {}", staff.getUsername());
        }

        if (!updated) {
            throw new ResourceNotFoundException("Không tìm thấy tài khoản gắn với email: " + targetEmail);
        }

        // Xóa mã OTP sau khi đổi mật khẩu thành công để tránh tái sử dụng
        otpStore.delete(targetEmail);
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) {
            return email;
        }
        int atIndex = email.indexOf("@");
        String name = email.substring(0, atIndex);
        String domain = email.substring(atIndex);
        if (name.length() <= 3) {
            return name.charAt(0) + "***" + domain;
        }
        return name.substring(0, 2) + "***" + name.charAt(name.length() - 1) + domain;
    }

    private String resolveCanonicalEmail(String identifier) {
        String key = identifier == null ? "" : identifier.trim();
        Optional<PatientProfile> patient = patientProfileRepository.findByEmail(key)
                .or(() -> patientProfileRepository.findByUsername(key))
                .or(() -> patientProfileRepository.findByPhone(key));
        if (patient.isPresent() && patient.get().getEmail() != null && !patient.get().getEmail().isBlank()) {
            return patient.get().getEmail().trim().toLowerCase();
        }
        Optional<StaffAccount> staff = staffAccountRepository.findByEmail(key)
                .or(() -> staffAccountRepository.findByUsername(key))
                .or(() -> staffAccountRepository.findByPhone(key));
        if (staff.isPresent() && staff.get().getEmail() != null && !staff.get().getEmail().isBlank()) {
            return staff.get().getEmail().trim().toLowerCase();
        }
        return key.toLowerCase();
    }
}
