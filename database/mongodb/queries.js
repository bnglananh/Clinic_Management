/**
 * SMART CLINIC EMR – Tập lệnh mongosh chuẩn (Copy & Paste trực tiếp vào MongoDB Compass >_MONGOSH hoặc CLI)
 *
 * Cách dùng 1 (Copy từng lệnh): Mở tab >_MONGOSH trong MongoDB Compass, chạy `use clinic_db` rồi copy bất kỳ lệnh nào bên dưới dán vào là chạy ngay.
 * Cách dùng 2 (Chạy cả file):
 *     mongosh mongodb://localhost:27017/clinic_db database/mongodb/queries.js
 *     docker exec -i clinic-mongodb mongosh clinic_db < database/mongodb/queries.js
 */

use('clinic_db');

// =========================================================================
// 1. BỆNH NHÂN & TÀI KHOẢN CỔNG BỆNH NHÂN (patients)
// =========================================================================

// 1.1 Xem toàn bộ danh sách bệnh nhân (ẩn mật khẩu)
db.patients.find({}, { password: 0 }).sort({ patientCode: 1 });

// 1.2 Chỉ xem các bệnh nhân đã kích hoạt tài khoản đăng nhập (có username)
db.patients.find(
  { username: { $exists: true, $ne: null } },
  { patientCode: 1, username: 1, fullName: 1, phone: 1, email: 1, status: 1 }
);

// 1.3 Tìm bệnh nhân theo tên, mã BN, SĐT hoặc CCCD (như GET /api/patients?q=...)
db.patients.find(
  {
    $or: [
      { fullName: { $regex: 'Phạm', $options: 'i' } },
      { patientCode: { $regex: 'Phạm', $options: 'i' } },
      { phone: { $regex: 'Phạm' } },
      { identityCardNumber: { $regex: 'Phạm' } },
    ],
  },
  { patientCode: 1, fullName: 1, phone: 1, identityCardNumber: 1, allergies: 1 }
);

// 1.4 Tìm kiếm toàn văn bằng Text Index (fullName, patientCode)
db.patients.find({ $text: { $search: 'Phạm' } }, { fullName: 1, patientCode: 1, phone: 1 });

// 1.5 Lọc tài khoản bệnh nhân đang bị khóa (LOCKED)
db.patients.find({ status: 'LOCKED' }, { patientCode: 1, username: 1, fullName: 1, phone: 1, status: 1 });

// =========================================================================
// 2. TÀI KHOẢN NHÂN VIÊN & LỊCH TRỰC BÁC SĨ (staff_accounts, doctor_schedules)
// =========================================================================

// 2.1 Xem danh sách toàn bộ nhân viên & phân quyền RBAC (ẩn mật khẩu)
db.staff_accounts.find({}, { password: 0 }).sort({ role: 1, fullName: 1 });

// 2.2 Lọc danh sách bác sĩ đang hoạt động (DOCTOR & ACTIVE)
db.staff_accounts.find(
  { role: 'DOCTOR', status: 'ACTIVE' },
  { username: 1, fullName: 1, title: 1, department: 1, status: 1 }
);

// 2.3 Xem lịch trực bác sĩ sắp tới (doctor_schedules)
db.doctor_schedules.find(
  { status: 'CONFIRMED' },
  { doctorId: 1, doctorName: 1, specialty: 1, roomName: 1, date: 1, shift: 1 }
).sort({ date: 1, shift: 1 });

// =========================================================================
// 3. LỊCH HẸN 15 PHÚT & HÀNG ĐỢI KHÁM (appointments, queue_tickets)
// =========================================================================

// 3.1 Xem danh sách lịch hẹn đã xác nhận, mới nhất trước (GET /api/appointments)
db.appointments.find(
  { status: { $ne: 'CANCELLED' } },
  { appointmentCode: 1, patientName: 1, doctorName: 1, department: 1, appointmentDate: 1, timeSlot: 1, status: 1 }
).sort({ appointmentDate: -1, timeSlot: 1 });

// 3.2 Lịch hẹn kèm nhóm máu & tiền sử dị ứng từ hồ sơ bệnh nhân ($lookup)
db.appointments.aggregate([
  { $lookup: { from: 'patients', localField: 'patientId', foreignField: '_id', as: 'patient' } },
  { $unwind: { path: '$patient', preserveNullAndEmptyArrays: true } },
  {
    $project: {
      _id: 0,
      appointmentCode: 1,
      patientName: 1,
      appointmentDate: 1,
      timeSlot: 1,
      bloodType: '$patient.bloodType',
      allergies: '$patient.allergies',
    },
  },
  { $limit: 10 },
]);

// 3.3 Xem hàng đợi khám hiện tại sắp theo mức ưu tiên / thứ tự gọi số (queue_tickets)
db.queue_tickets.find(
  {},
  { ticketNumber: 1, patientName: 1, roomName: 1, doctorName: 1, status: 1, priority: 1, sortOrder: 1 }
).sort({ sortOrder: 1 });

// 3.4 Lọc các phiếu đang chờ khám (WAITING) hoặc đã có kết quả CLS (RESULTS_READY)
db.queue_tickets.find(
  { status: { $in: ['WAITING', 'RESULTS_READY'] } },
  { ticketNumber: 1, patientName: 1, roomName: 1, status: 1, sortOrder: 1 }
).sort({ sortOrder: 1 });

// =========================================================================
// 4. BỆNH ÁN ĐIỆN TỬ EMR, DANH MỤC ICD-10 & CẬN LÂM SÀNG (medical_records, icd10_codes)
// =========================================================================

// 4.1 Xem các hồ sơ bệnh án mới nhất (tóm tắt)
db.medical_records.find(
  {},
  { visitCode: 1, patientName: 1, doctorName: 1, department: 1, visitDate: 1, isLocked: 1, followUpDays: 1 }
).sort({ visitDate: -1 });

// 4.2 Tìm bệnh án có mã chẩn đoán ICD-10 là I10 hoặc kê thuốc Amlor
db.medical_records.find(
  { $or: [{ 'diagnoses.code': 'I10' }, { 'prescriptions.name': { $regex: 'Amlor', $options: 'i' } }] },
  { visitCode: 1, patientName: 1, visitDate: 1, diagnoses: 1, prescriptions: 1 }
);

// 4.3 Xem danh sách chỉ định Cận lâm sàng đang chờ trả kết quả (services.status = PENDING)
db.medical_records.aggregate([
  { $unwind: { path: '$services', includeArrayIndex: 'serviceIndex' } },
  { $match: { 'services.status': { $in: [null, 'PENDING'] } } },
  {
    $project: {
      visitCode: 1,
      patientName: 1,
      doctorName: 1,
      visitDate: 1,
      serviceIndex: 1,
      serviceName: '$services.name',
      status: { $ifNull: ['$services.status', 'PENDING'] },
    },
  },
]);

// 4.4 Tra cứu danh mục mã bệnh ICD-10 theo mã hoặc tên bệnh
db.icd10_codes.find(
  { $or: [{ code: { $regex: '^I10', $options: 'i' } }, { nameVi: { $regex: 'tăng huyết áp', $options: 'i' } }] },
  { code: 1, nameVi: 1, nameEn: 1, chapter: 1 }
).limit(15);

// =========================================================================
// 5. VIỆN PHÍ & THANH TOÁN VIETQR / TIỀN MẶT (bills)
// =========================================================================

// 5.1 Xem danh sách toàn bộ hóa đơn (mới nhất trước)
db.bills.find(
  {},
  { billCode: 1, patientName: 1, totalAmount: 1, paymentStatus: 1, paymentMethod: 1, paidAt: 1, createdAt: 1 }
).sort({ createdAt: -1 });

// 5.2 Lọc hóa đơn chưa thanh toán (UNPAID)
db.bills.find(
  { paymentStatus: 'UNPAID' },
  { billCode: 1, patientName: 1, phone: 1, totalAmount: 1, createdAt: 1 }
).sort({ createdAt: -1 });

// 5.3 Lọc các hóa đơn đã thanh toán qua VietQR
db.bills.find(
  { paymentStatus: 'PAID', paymentMethod: 'VIETQR' },
  { billCode: 1, patientName: 1, totalAmount: 1, paidAt: 1 }
).sort({ paidAt: -1 });

// =========================================================================
// 6. KHO THUỐC, GIAO DỊCH KHO & DỰ BÁO NGÀY HẾT THUỐC (pharmacy_drugs, stock_transactions)
// =========================================================================

// 6.1 Xem toàn bộ danh mục thuốc & tồn kho hiện tại
db.pharmacy_drugs.find(
  {},
  { code: 1, name: 1, activeIngredient: 1, unit: 1, unitPrice: 1, stockQuantity: 1, status: 1 }
).sort({ stockQuantity: 1 });

// 6.2 Cảnh báo thuốc sắp hết hàng (tồn kho <= 10, còn kinh doanh)
db.pharmacy_drugs.find(
  { status: 'ACTIVE', stockQuantity: { $lte: 10 } },
  { code: 1, name: 1, stockQuantity: 1, unit: 1 }
).sort({ stockQuantity: 1 });

// 6.3 Xem lịch sử nhập/xuất kho gần nhất
db.stock_transactions.find(
  {},
  { drugId: 1, type: 1, quantityChange: 1, note: 1, performedBy: 1, timestamp: 1 }
).sort({ timestamp: -1 }).limit(20);

// =========================================================================
// 7. DỊCH VỤ KỸ THUẬT, THÔNG BÁO & HỆ THỐNG (medical_services, notifications, counters)
// =========================================================================

// 7.1 Xem bảng giá danh mục dịch vụ kỹ thuật đang mở
db.medical_services.find(
  { active: true },
  { serviceCode: 1, serviceName: 1, category: 1, roomName: 1, price: 1, unit: 1 }
).sort({ category: 1, serviceName: 1 });

// 7.2 Xem thông báo chưa đọc của bệnh nhân Phạm Văn An (usr-pat-01)
db.notifications.find(
  { userId: 'usr-pat-01', isRead: false },
  { title: 1, content: 1, type: 1, createdAt: 1 }
).sort({ createdAt: -1 });

// 7.3 Kiểm tra bộ đếm sinh mã tự động (counters) & hàng đợi outbox Cassandra
db.counters.find({});
db.cassandra_outbox.find({});

// =========================================================================
// 8. BÁO CÁO THỐNG KÊ (AGGREGATION PIPELINES)
// =========================================================================

// 8.1 Thống kê doanh thu theo trạng thái thanh toán (PAID / UNPAID / CANCELLED)
db.bills.aggregate([
  { $group: { _id: '$paymentStatus', soHoaDon: { $sum: 1 }, tongTien: { $sum: '$totalAmount' } } },
  { $sort: { tongTien: -1 } },
]);

// 8.2 Đối soát doanh thu đã thu theo phương thức (CASH vs VIETQR)
db.bills.aggregate([
  { $match: { paymentStatus: 'PAID' } },
  { $group: { _id: '$paymentMethod', soHoaDon: { $sum: 1 }, tongDoanhThu: { $sum: '$totalAmount' } } },
  { $sort: { tongDoanhThu: -1 } },
]);

// 8.3 Số lượt khám theo chuyên khoa
db.medical_records.aggregate([
  { $group: { _id: '$department', luotKham: { $sum: 1 } } },
  { $sort: { luotKham: -1 } },
]);

// 8.4 Top 5 chẩn đoán ICD-10 phổ biến nhất
db.medical_records.aggregate([
  { $unwind: '$diagnoses' },
  { $group: { _id: { code: '$diagnoses.code', ten: '$diagnoses.nameVi' }, soLan: { $sum: 1 } } },
  { $sort: { soLan: -1 } },
  { $limit: 5 },
]);

// 8.5 Giá trị tồn kho theo nhà sản xuất (Decimal128 × số lượng)
db.pharmacy_drugs.aggregate([
  { $match: { status: 'ACTIVE' } },
  {
    $group: {
      _id: '$manufacturer',
      soThuoc: { $sum: 1 },
      giaTriTon: { $sum: { $multiply: ['$importPrice', '$stockQuantity'] } },
    },
  },
  { $sort: { giaTriTon: -1 } },
]);

// =========================================================================
// 9. THAO TÁC THÊM / SỬA / XÓA MẪU (CRUD DEMO - TỰ DỌN SẠCH Ở CUỐI)
// =========================================================================

// 9.1 Thêm bệnh nhân demo
db.patients.insertOne({
  _id: 'usr-pat-demo',
  patientCode: 'BN-2026-DEMO',
  fullName: 'Nguyễn Văn Demo',
  dateOfBirth: '1988-03-12',
  gender: 'NAM',
  phone: '0900000999',
  email: 'demo.patient@example.com',
  identityCardNumber: '079088009999',
  allergies: 'Dị ứng Penicillin',
  bloodType: 'A+',
  role: 'PATIENT',
  status: 'ACTIVE',
  totalVisits: 0,
  createdAt: new Date().toISOString().slice(0, 10),
});

// 9.2 Cập nhật địa chỉ bệnh nhân demo
db.patients.updateOne(
  { _id: 'usr-pat-demo' },
  { $set: { address: '1 Lê Duẩn, Quận 1, TP.HCM', updatedAt: new Date().toISOString().slice(0, 10) } }
);

// 9.3 Tăng / hoàn tác tồn kho thuốc nguyên tử ($inc)
db.pharmacy_drugs.updateOne({ code: 'PAN500' }, { $inc: { stockQuantity: 50 } });
db.pharmacy_drugs.updateOne({ code: 'PAN500' }, { $inc: { stockQuantity: -50 } });

// 9.4 Xóa bản ghi demo vừa tạo
db.patients.deleteOne({ _id: 'usr-pat-demo' });
