# Phân công nhiệm vụ đề xuất

## Căn cứ và nguyên tắc

Tài liệu báo cáo đồ án hiện có ghi Bùi Ngọc Lan Anh thực hiện phần lớn frontend, backend, kiểm thử và quản lý mã nguồn; Nguyễn Hoài Phong phụ trách tích hợp bốn CSDL NoSQL và kết nối frontend với backend; phần vai trò của Nguyễn Đức Tâm cùng một số nhiệm vụ khảo sát, báo cáo, video còn để trống. Bảng dưới đây là phương án phân công cân bằng cho phần rà soát, hoàn thiện và bàn giao hiện tại; không thay thế việc xác nhận đóng góp thực tế đã làm trong các mốc trước.

Nguyên tắc chia: Lan Anh làm đầu mối frontend và nhận một phần backend/API cùng MongoDB; Phong nhận một phần backend/API cùng Redis; Tâm nhận một phần backend/API cùng Cassandra, Neo4j và kiểm thử tích hợp. Backend được chia thành ba nhóm controller/service tương đương về phạm vi; mỗi người chịu trách nhiệm cả xử lý nghiệp vụ, validation, truy cập dữ liệu và kiểm thử của nhóm mình. Cả ba cùng rà soát luồng xuyên suốt các phân hệ.

## Phân công theo thành viên

| Thành viên | Phần phụ trách chính | Công việc cụ thể | Sản phẩm bàn giao | Tỷ trọng dự kiến |
|---|---|---|---|---:|
| **Bùi Ngọc Lan Anh** | **Frontend; backend nhóm bệnh nhân; MongoDB** | Rà soát giao diện Angular cho 4 vai trò; hoàn thiện luồng và kiểm tra UI/E2E. Phụ trách backend nhóm bệnh nhân: xác thực/tài khoản (`AuthController`, `AdminPatientAccountController`), hồ sơ (`PatientController`, `UserProfileController`), đặt lịch (`AppointmentController`) và thông báo (`NotificationController`), gồm service, validation, truy cập dữ liệu và kiểm thử. Với MongoDB, đối chiếu document/collection và dữ liệu mẫu liên quan các luồng này; viết phần frontend, backend nhóm bệnh nhân và MongoDB trong báo cáo; trình bày demo giao diện. | Frontend; 6 controller/service thuộc nhóm bệnh nhân; kiểm thử tương ứng; checklist MongoDB; phần báo cáo và kịch bản demo. | **34%** |
| **Nguyễn Hoài Phong** | **Backend nhóm vận hành; Redis** | Phụ trách backend nhóm vận hành: tiếp đón (`ReceptionController`), hàng đợi (`QueueController`), thanh toán (`BillingController`), lịch bác sĩ (`DoctorScheduleController`), báo cáo (`ReportController`) và nhật ký (`AuditLogController`), gồm service, validation, truy cập dữ liệu và kiểm thử. Với Redis, rà soát khóa/TTL, giữ chỗ lịch, bộ đếm hàng đợi và giới hạn đăng nhập; viết phần backend nhóm vận hành và Redis trong báo cáo; trình bày demo nghiệp vụ. | 6 controller/service thuộc nhóm vận hành; kiểm thử tương ứng; checklist Redis và script đối chiếu; phần báo cáo và kịch bản demo. | **33%** |
| **Nguyễn Đức Tâm** | **Backend nhóm khám chữa bệnh; Cassandra, Neo4j; kiểm thử tích hợp** | Phụ trách backend nhóm khám chữa bệnh/quản trị chuyên môn: bệnh án (`MedicalRecordController`), nhà thuốc (`PharmacyController`), dịch vụ (`MedicalServiceController`), an toàn kê đơn (`PrescriptionSafetyController`), tài khoản nhân viên (`StaffAccountController`) và OpenAPI (`OpenApiController`), gồm service, validation, truy cập dữ liệu và kiểm thử. Đối chiếu Cassandra (sinh hiệu, audit), Neo4j (thuốc, hoạt chất, tương tác/chống chỉ định), script và đồng bộ dữ liệu; kiểm thử tích hợp/hồi quy, thu thập minh chứng; viết phần phụ trách và điều phối ghép video/demo. | 6 controller/service thuộc nhóm; kiểm thử tương ứng; checklist Cassandra/Neo4j; kết quả tích hợp và minh chứng; phần báo cáo và bản ghép demo. | **33%** |

## Chia backend theo nhóm API

Mỗi nhóm sở hữu controller cùng service, DTO/validation, xử lý lỗi cục bộ, truy cập dữ liệu và unit/API test liên quan. Việc dùng chung như cấu hình bảo mật, chuẩn phản hồi lỗi, transaction xuyên kho và quy ước API cần được cả ba review.

| Nhóm phụ trách | Controller/API | Phần dữ liệu liên quan |
|---|---|---|
| Lan Anh | `AuthController`, `AdminPatientAccountController`, `PatientController`, `UserProfileController`, `AppointmentController`, `NotificationController` | MongoDB cho bệnh nhân, hồ sơ, lịch hẹn và dữ liệu hiển thị phía bệnh nhân. |
| Phong | `ReceptionController`, `QueueController`, `BillingController`, `DoctorScheduleController`, `ReportController`, `AuditLogController` | Redis cho giữ chỗ, số thứ tự và trạng thái ngắn hạn; phối hợp Tâm khi audit được ghi sang Cassandra. |
| Tâm | `MedicalRecordController`, `PharmacyController`, `MedicalServiceController`, `PrescriptionSafetyController`, `StaffAccountController`, `OpenApiController` | Cassandra cho sinh hiệu/audit; Neo4j cho quan hệ thuốc và cảnh báo an toàn. |

## Công việc chung và cách phối hợp

| Việc chung | Người chịu trách nhiệm điều phối | Cách chia |
|---|---|---|
| Kiểm thử luồng từ giao diện đến CSDL | Tâm tổng hợp | Lan Anh kiểm tra UI, API nhóm bệnh nhân và MongoDB; Phong kiểm tra API vận hành và Redis; Tâm kiểm tra API khám chữa bệnh, Cassandra, Neo4j và kết quả tích hợp. |
| Báo cáo cuối và đối chiếu minh chứng | Tâm tổng hợp nội dung | Mỗi người viết và tự kiểm tra phần mình phụ trách; cả nhóm rà lại số liệu, ảnh chụp và mô tả trước khi chốt. |
| Video/demo | Tâm ghép và kiểm tra thời lượng | Lan Anh trình bày giao diện; Phong trình bày nghiệp vụ/API; Tâm trình bày dữ liệu NoSQL, kiểm thử và kết quả. |
| Sửa lỗi liên phân hệ | Người sở hữu phân hệ chính | Người phát hiện ghi bước tái hiện và bằng chứng; chủ phân hệ sửa; thành viên liên quan xác nhận lại luồng. |

## Tiêu chí cân bằng

- Backend được chia thành ba nhóm, mỗi nhóm 6 controller; ước lượng lại theo độ phức tạp thực tế khi chốt tiến độ.
- Mỗi thành viên có một phần CSDL cụ thể; các hệ thống đều được đối chiếu với backend và giao diện.
- Tỷ trọng là ước lượng cho đợt hoàn thiện/bàn giao, không phải số liệu chấm công hay kết luận về đóng góp lịch sử.
- Nếu cập nhật bảng phân công trong báo cáo chính thức, cả nhóm cần xác nhận phần việc đã thực hiện và thời gian thực tế trước khi thay các dòng `[Nhóm bổ sung]`.
