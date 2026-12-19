package vn.clinic.model;

import java.text.Normalizer;

/** Chuẩn hóa giới tính về mã dùng chung toàn hệ thống: NAM / NU / KHAC. */
public final class GenderCodes {
    private GenderCodes() {
    }

    public static String normalize(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String s = Normalizer.normalize(raw.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").replace('đ', 'd').replace('Đ', 'D').toUpperCase();
        return switch (s) {
            case "NAM", "MALE", "M" -> "NAM";
            case "NU", "FEMALE", "F" -> "NU";
            default -> "KHAC";
        };
    }
}
