package vn.clinic.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.*;

/**
 * Ngày sinh dạng yyyy-MM-dd, không sau ngày hôm nay và không trước năm 1900.
 * Để trống (null / "") được coi là hợp lệ – dùng kèm {@code @NotBlank} khi bắt buộc.
 */
@Documented
@Constraint(validatedBy = BirthDateValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
public @interface BirthDate {
    String message() default "Ngày sinh không hợp lệ (định dạng yyyy-MM-dd, không được ở tương lai)";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
