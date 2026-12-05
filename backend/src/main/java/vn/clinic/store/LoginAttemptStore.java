package vn.clinic.store;

import java.time.Duration;

/**
 * Đếm số lần đăng nhập sai liên tiếp của một tài khoản (BR-30).
 * Redis: {@code auth:login-fail:{accountId}} – STRING số nguyên (INCR), TTL 15 phút tính từ lần sai gần nhất.
 * Đủ {@link #MAX_FAILED_ATTEMPTS} lần thì tài khoản bị khóa tạm cho tới khi key hết hạn,
 * đăng nhập đúng không làm giảm số đếm khi đang bị khóa; quản trị viên mở khóa hoặc đặt lại mật khẩu thì xóa key.
 */
public interface LoginAttemptStore {

    int MAX_FAILED_ATTEMPTS = 5;
    Duration LOCK_DURATION = Duration.ofMinutes(15);

    /** Ghi nhận một lần sai, trả về số lần sai liên tiếp hiện tại. */
    int recordFailure(String accountId);

    int failedAttempts(String accountId);

    void reset(String accountId);

    default boolean isLocked(String accountId) {
        return failedAttempts(accountId) >= MAX_FAILED_ATTEMPTS;
    }
}
