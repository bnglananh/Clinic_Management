# Kiểm thử tự động toàn hệ thống theo role

**Ngày chạy:** 15/12/2026 · **Môi trường:** Windows / Python 3.13 / Spring Boot `localhost:8083` / Angular `localhost:4200` / Docker NoSQL.

## Phạm vi testcase nguồn

`SmartClinic_TestCases.xlsx` có 519 testcase trên 24 use case:

| Role | Use case | Số testcase |
|---|---|---:|
| Bệnh nhân | UC01–UC08 | 186 |
| Lễ tân / thu ngân | UC09–UC13 | 113 |
| Bác sĩ | UC14–UC18 | 104 |
| Admin | UC19–UC24 | 116 |
| **Tổng** | **UC01–UC24** | **519** |

## Kết quả sau khi sửa lỗi

- **Backend Java:** 168/168 test pass (`mvnw test`).
- **API tích hợp:** 116/116 test pass (`pytest -v`), gồm các suite bệnh nhân, lễ tân, bác sĩ, admin, concurrency và DB integrity.
- **E2E:** 18/18 test pass (`npm test`), kiểm tra các luồng chính của cả bốn role trên desktop và responsive ở 375×812.
- **API bệnh nhân mở rộng:** các ca CCCD, kiểm tra mật khẩu, OTP, quên mật khẩu, lịch/slot, IDOR EMR/sinh hiệu/hóa đơn, thông báo và VietQR đều pass.
- **Responsive:** phần header bệnh nhân không còn tràn ngang trên `/patient/queue` ở viewport mobile.
- **Dữ liệu kiểm thử:** không reset database. Kịch bản demo đã tiêu hao 30 viên WAR02 qua ba lượt API chạy thành công; đã nhập bù và xác minh tồn kho trở lại 150.

## Các lỗi đã sửa

1. **IDOR lịch khám:** danh sách `/api/appointments` của bệnh nhân luôn lọc theo `uid` trong JWT; xem chi tiết theo ID hoặc mã lịch đối chiếu chủ sở hữu.
2. **IDOR bệnh án và sinh hiệu:** các endpoint chi tiết EMR, mã lượt khám, visit ID và lịch sử sinh hiệu kiểm tra `patientId` theo JWT.
3. **IDOR hóa đơn:** xem theo ID/mã hóa đơn và thao tác thanh toán QR/VNPay/thu tiền/hủy đều kiểm tra chủ sở hữu khi người gọi là bệnh nhân; danh sách hóa đơn toàn hệ thống bị chặn với bệnh nhân.
4. **Xác nhận đặt lịch không giữ slot:** bệnh nhân phải có lock Redis do chính JWT của mình giữ trước khi xác nhận; client không thể mạo danh `ownerId` khi giữ/nhả slot.
5. **Bác sĩ không có lịch:** API `/api/appointments/slots` trả danh sách rỗng khi không có ca trực `CONFIRMED` trong ngày và chỉ trả khung giờ thuộc ca trực.
6. **Đăng nhập CCCD:** bổ sung tra cứu hồ sơ bệnh nhân bằng `identityCardNumber`.
7. **Mật khẩu yếu:** đăng ký, đặt lại và đổi mật khẩu yêu cầu ít nhất 8 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt; cập nhật validator frontend tương ứng.
8. **OTP:** xóa OTP sau 3 lần nhập sai.
9. **Dò tài khoản qua quên mật khẩu:** email/định danh không tồn tại nhận HTTP 200 và thông điệp chung; luồng OTP vẫn tra về email chuẩn để xác minh.
10. **Tràn ngang mobile:** bố cục `.patient-controls` chuyển dòng và thu gọn phần tên hồ sơ trên viewport nhỏ.

## Truy vết 519 testcase Excel

File [ALL_ROLE_TESTCASE_TRACE.csv](</E:/doan_nosql/tests/results/ALL_ROLE_TESTCASE_TRACE.csv>) giữ nguyên mã, role, loại test, độ ưu tiên, bước và kết quả mong đợi từ Excel. Theo ánh xạ testcase có mã xuất hiện tường minh trong test script:

- 105/519 testcase được liên kết tường minh tới mã test tự động; 105 liên kết pass.
- 414 testcase chưa có liên kết tường minh tới test tự động cụ thể. Các suite rộng có thể kiểm tra một phần hành vi của chúng, nhưng chưa có truy vết đủ để kết luận từng testcase Excel đã chạy.

Vì vậy, **toàn bộ suite tự động hiện có đã pass, nhưng chưa thể khẳng định 519/519 testcase Excel đã được tự động hóa và thực thi**.

## Chạy lại

```powershell
cd backend
.\mvnw.cmd test

cd ../tests/api
$env:CLINIC_API_URL = 'http://localhost:8083'
python -m pytest -v

cd ../e2e
npm test
```
