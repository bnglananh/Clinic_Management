# Báo cáo kiểm thử role Bệnh nhân

> Báo cáo mới nhất của cả bốn role: [BAO_CAO_KIEM_THU_TAT_CA_ROLE.md](</E:/doan_nosql/tests/BAO_CAO_KIEM_THU_TAT_CA_ROLE.md>).

- **Ngày chạy:** 15/12/2026 (Asia/Bangkok)
- **Phạm vi:** UC01–UC08 trong `tests/SmartClinic_TestCases.xlsx`, các ca API mở rộng và luồng portal E2E.
- **Môi trường:** Frontend `localhost:4200`, backend `localhost:8083`, MongoDB, Redis, Cassandra và Neo4j.
- **Kết quả:** suite Java 168/168 pass; API toàn hệ thống 116/116 pass; E2E toàn hệ thống 18/18 pass. 20 ca API mở rộng bệnh nhân và responsive mobile đều pass.
- **Dữ liệu:** không reset database. Ba lần chạy full API thành công đã trừ tổng cộng 30 viên WAR02 trong kịch bản demo; tồn kho đã được khôi phục và xác minh ở mức seed 150.

## Kết quả theo chức năng bệnh nhân

| Nhóm | Kết quả |
|---|---|
| Đăng ký, đăng nhập SĐT/CCCD, hồ sơ và chính sách mật khẩu | Pass |
| OTP, đặt lại mật khẩu, phản hồi quên mật khẩu không tiết lộ tài khoản | Pass |
| Xem/đặt/dời/hủy lịch; phải giữ slot Redis trước khi xác nhận | Pass |
| Không hiển thị slot bác sĩ không có ca trực | Pass |
| Theo dõi hàng đợi và chống truy cập chéo bệnh nhân | Pass |
| Xem bệnh án, sinh hiệu của chính mình; chặn IDOR | Pass |
| Xem hóa đơn, tạo VietQR và chặn xem/thao tác hóa đơn của người khác | Pass |
| Thông báo và đánh dấu đã đọc | Pass |
| Portal bệnh nhân trên desktop và mobile 375×812 | Pass; không tràn ngang ở queue/records/billing |

Các test chức năng mới nằm tại [test_patient_extended_cases.py](</E:/doan_nosql/tests/api/test_patient_extended_cases.py>); kiểm tra responsive tại `tests/e2e/specs/06_ui_responsive_nav.spec.ts`.

## Lỗi đã xử lý

- Chặn IDOR lịch, chi tiết EMR, sinh hiệu và hóa đơn bằng kiểm tra chủ sở hữu từ JWT.
- Bắt buộc patient giữ slot Redis của mình trước khi xác nhận lịch; bỏ qua `ownerId` giả do client gửi.
- Chỉ trả các slot thuộc ca trực bác sĩ đã xác nhận trong ngày.
- Hỗ trợ đăng nhập bằng CCCD.
- Đồng bộ chính sách mật khẩu 8+ ký tự và đủ nhóm ký tự ở backend/frontend.
- Hủy OTP sau 3 lần nhập sai và dùng phản hồi chung cho yêu cầu quên mật khẩu.
- Sửa bố cục header mobile để không tràn ngang.

## Giới hạn truy vết

Excel có 186 testcase role bệnh nhân. Suite hiện tại đã pass các ca tự động đang có, nhưng bảng truy vết tổng thể vẫn còn testcase chưa liên kết tường minh với test script. Không nên hiểu kết quả suite pass là 186/186 testcase Excel đã tự động hóa.
