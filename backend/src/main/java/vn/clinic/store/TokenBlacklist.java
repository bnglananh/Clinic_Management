package vn.clinic.store;

import java.time.Duration;
import java.util.Optional;

/** Danh sách JWT đã thu hồi, theo dõi phiên đăng nhập theo user và lưu refresh token (Redis). */
public interface TokenBlacklist {

    void revoke(String jti, Duration remaining);

    boolean isRevoked(String jti);

    /** Ghi nhận jti đang hoạt động của user để có thể thu hồi ngay khi khóa tài khoản / đổi mật khẩu. */
    default void trackUserToken(String userId, String jti, Duration ttl) {
    }

    /** Thu hồi toàn bộ JWT đang hoạt động của user. */
    default void revokeAllForUser(String userId, Duration ttl) {
    }

    /** Lưu refresh token ánh xạ sang userId với TTL. */
    default void storeRefreshToken(String refreshToken, String userId, Duration ttl) {
    }

    /** Đọc và tiêu thụ (rotate) refresh token; trả về userId nếu hợp lệ. */
    default Optional<String> consumeRefreshToken(String refreshToken) {
        return Optional.empty();
    }
}
