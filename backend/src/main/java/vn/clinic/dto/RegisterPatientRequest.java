package vn.clinic.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Bệnh nhân tự đăng ký tài khoản trực tuyến. Số điện thoại là tên đăng nhập. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RegisterPatientRequest {

    @NotBlank(message = "Họ tên không được để trống")
    private String fullName;

    @NotBlank(message = "Số điện thoại không được để trống")
    @Pattern(regexp = "^0\\d{9}$", message = "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0")
    private String phone;

    @Email(message = "Email không hợp lệ")
    private String email;

    @vn.clinic.validation.BirthDate
    private String dateOfBirth;
    private String gender;
    @jakarta.validation.constraints.Pattern(regexp = "^$|[0-9]{9}|[0-9]{12}", message = "Số CCCD/CMND phải gồm 12 chữ số (hoặc CMND cũ 9 chữ số)")
    private String identityCardNumber;

    @NotBlank(message = "Mật khẩu không được để trống")
    @Size(min = 8, message = "Mật khẩu tối thiểu 8 ký tự")
    @Pattern(regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).+$", message = "Mật khẩu cần có chữ hoa, chữ thường, chữ số và ký tự đặc biệt")
    private String password;
}
