package vn.clinic.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;

public class BirthDateValidator implements ConstraintValidator<BirthDate, String> {

    private static final LocalDate MIN = LocalDate.of(1900, 1, 1);

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) return true;
        try {
            LocalDate d = LocalDate.parse(value.trim().length() > 10 ? value.trim().substring(0, 10) : value.trim());
            return !d.isAfter(LocalDate.now()) && !d.isBefore(MIN);
        } catch (DateTimeParseException e) {
            return false;
        }
    }
}
