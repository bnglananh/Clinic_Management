/**
 * ==============================================================================================
 * DỰ ÁN SMART CLINIC EMR - TẬP LỆNH TRUY VẤN MONGODB THEO TÍNH NĂNG NGHIỆP VỤ
 * Database: clinic_db (Document Database)
 *
 * Tên collection, tên trường và giá trị enum trong file này khớp với cách backend lưu dữ liệu
 * (backend/src/main/java/vn/clinic/model/*.java, collection theo repository/mongo/*.java)
 * và với dữ liệu mẫu scripts/mongodb/seed/*.json – document tạo ra ở đây backend đọc được bình thường.
 *
 * Cách chạy:
 *   1. Chạy trực tiếp với mongosh:
 *      mongosh mongodb://localhost:27017/clinic_db scripts/mongodb/queries_by_feature.js
 *   2. Chạy qua Docker Container:
 *      docker exec -i clinic-mongodb mongosh clinic_db < scripts/mongodb/queries_by_feature.js
 *
 * Script tự dọn dữ liệu demo ở cuối (và dọn trước khi chạy, phòng lần chạy trước bị dừng giữa chừng).
 * ==============================================================================================
 */

db = db.getSiblingDB('clinic_db');

const printHeader = (featureCode, title) => {
  print('\n' + '='.repeat(85));
  print(`[${featureCode}] ${title}`);
  print('='.repeat(85));
};

const showResult = (label, cursorOrValue) => {
  print(`\n>>> Kết quả: ${label}`);
  if (!cursorOrValue) {
    print('null');
    return;
  }
  if (typeof cursorOrValue.toArray === 'function') {
    printjson(cursorOrValue.toArray());
  } else {
    printjson(cursorOrValue);
  }
};

const nowIso = () => new Date().toISOString();
const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD – backend lưu ngày dạng chuỗi ISO

// Mã định danh của dữ liệu demo
const DEMO = {
  patientId: 'usr-pat-script-demo',
  walkinPatientId: 'usr-pat-walkin-script-demo',
  appointmentId: 'apt-script-demo',
  cancelledAppointmentId: 'apt-script-cancel-demo',
  ticketId: 'q-script-demo',
  recordId: 'REC-SCRIPT-DEMO',
  billId: 'bill-script-demo',
  vietqrBillId: 'bill-vietqr-script-demo',
  stockTxId: 'TX-SCRIPT-DEMO',
  importTxId: 'TX-IMPORT-SCRIPT-DEMO',
  notificationId: 'NOTIF-SCRIPT-DEMO',
  staffId: 'usr-staff-script-demo',
  drugId: 'DRUG-SCRIPT-DEMO',
  serviceId: 'SVC-SCRIPT-DEMO',
  scheduleId: 'SCH-SCRIPT-DEMO',
};

const cleanup = () => {
  db.patients.deleteOne({ _id: DEMO.patientId });
  db.patients.deleteOne({ _id: DEMO.walkinPatientId });
  db.appointments.deleteOne({ _id: DEMO.appointmentId });
  db.appointments.deleteOne({ _id: DEMO.cancelledAppointmentId });
  db.queue_tickets.deleteOne({ _id: DEMO.ticketId });
  db.medical_records.deleteOne({ _id: DEMO.recordId });
  db.bills.deleteOne({ _id: DEMO.billId });
  db.bills.deleteOne({ _id: DEMO.vietqrBillId });
  db.notifications.deleteOne({ _id: DEMO.notificationId });
  db.staff_accounts.deleteOne({ _id: DEMO.staffId });
  db.pharmacy_drugs.deleteOne({ _id: DEMO.drugId });
  db.medical_services.deleteOne({ _id: DEMO.serviceId });
  db.doctor_schedules.deleteOne({ _id: DEMO.scheduleId });
  db.stock_transactions.deleteOne({ _id: DEMO.importTxId });
  // Hoàn lại tồn kho nếu script đã xuất kho (dựa vào phiếu giao dịch kho demo)
  const tx = db.stock_transactions.findOne({ _id: DEMO.stockTxId });
  if (tx) {
    db.pharmacy_drugs.updateOne({ _id: tx.drugId }, { $inc: { stockQuantity: -tx.quantityChange } });
    db.stock_transactions.deleteOne({ _id: DEMO.stockTxId });
  }
};
cleanup();

// ==============================================================================================
// PHÂN HỆ 1: QUẢN LÝ TIẾP ĐÓN & HỒ SƠ BỆNH NHÂN (collection: patients – model PatientProfile)
// ==============================================================================================
printHeader('FEATURE 1', 'QUẢN LÝ TIẾP ĐÓN & HỒ SƠ BỆNH NHÂN (PATIENTS)');

// 1.1 Thêm mới hồ sơ bệnh nhân khi đến phòng khám
db.patients.insertOne({
  _id: DEMO.patientId,
  patientCode: 'BN-2026-9999',
  fullName: 'Đặng Hoàng Long',
  dateOfBirth: '1992-08-15',
  gender: 'NAM',
  phone: '0912345678',
  email: 'hoanglong.dang@example.com',
  address: '45 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP.HCM',
  identityCardNumber: '079092008888',
  healthInsuranceNumber: 'DN4790123456789',
  bloodType: 'B+',
  allergies: 'Aspirin, NSAIDs', // chuỗi, phân tách bằng ", " – backend tách ra để cảnh báo dị ứng (Neo4j)
  medicalNotes: 'Tiền sử loét dạ dày (K25), tăng huyết áp (I10)',
  emergencyContactName: 'Đặng Hoàng Nam (Anh trai)',
  emergencyContactPhone: '0912345999',
  role: 'PATIENT',
  membershipTier: 'Tiêu chuẩn',
  totalVisits: 0,
  createdAt: today,
  updatedAt: today,
  _class: 'vn.clinic.model.PatientProfile',
});
print('[1.1 INSERT] Đã thêm hồ sơ bệnh nhân demo: BN-2026-9999');

// 1.2 Tìm kiếm bệnh nhân đa tiêu chí (Họ tên, Mã bệnh nhân, SĐT, CCCD) – như GET /api/patients?search=
showResult('1.2 Tìm kiếm bệnh nhân theo từ khóa "Long" hoặc SĐT/CCCD',
  db.patients.find(
    {
      $or: [
        { fullName: { $regex: 'Long', $options: 'i' } },
        { patientCode: { $regex: 'BN-2026-9999', $options: 'i' } },
        { phone: '0912345678' },
        { identityCardNumber: '079092008888' },
      ],
    },
    { patientCode: 1, fullName: 1, phone: 1, bloodType: 1, allergies: 1, healthInsuranceNumber: 1 }
  )
);

// 1.3 Tìm kiếm toàn văn bằng Text Index { fullName: 'text', patientCode: 'text' } (init-mongo.js)
showResult('1.3 Full-text search tìm "Nguyễn"',
  db.patients.find(
    { $text: { $search: 'Nguyễn' } },
    { score: { $meta: 'textScore' }, fullName: 1, patientCode: 1, phone: 1 }
  ).sort({ score: { $meta: 'textScore' } }).limit(3)
);

// 1.4 Cập nhật thông tin hành chính – như PUT /api/patients/{id}
db.patients.updateOne(
  { _id: DEMO.patientId },
  { $set: { address: '77 Lê Lợi, Phường Bến Thành, Quận 1, TP.HCM', updatedAt: today } }
);
print('[1.4 UPDATE] Đã cập nhật địa chỉ liên hệ của bệnh nhân');

// 1.5 Tăng số lần khám nguyên tử ($inc) khi bệnh nhân hoàn thành khám
db.patients.updateOne({ _id: DEMO.patientId }, { $inc: { totalVisits: 1 } });
print('[1.5 ATOMIC INC] Đã tăng totalVisits lên 1');

// ==============================================================================================
// PHÂN HỆ 2: ĐẶT LỊCH HẸN (collection: appointments – model Appointment)
// status: PENDING | CONFIRMED | CHECKED_IN | CANCELLED
// ==============================================================================================
printHeader('FEATURE 2', 'ĐẶT LỊCH HẸN & ĐIỀU PHỐI KHÁM (APPOINTMENTS)');

// 2.1 Tạo lịch hẹn khám (khung giờ dạng "HH:mm - HH:mm" như giao diện đặt lịch)
db.appointments.insertOne({
  _id: DEMO.appointmentId,
  appointmentCode: 'LH-2026-9999',
  patientId: DEMO.patientId,
  patientCode: 'BN-2026-9999',
  patientName: 'Đặng Hoàng Long',
  phone: '0912345678',
  department: 'Khoa Tim Mạch',
  doctorId: 'usr-doc-01',
  doctorName: 'TS.BS Trần Minh Hoàng',
  appointmentDate: today,
  timeSlot: '08:30 - 09:00',
  reasonForVisit: 'Tái khám tăng huyết áp và đau ngực nhẹ',
  status: 'CONFIRMED',
  createdAt: nowIso(),
  _class: 'vn.clinic.model.Appointment',
});
print('[2.1 INSERT] Đã lưu lịch hẹn khám mới: LH-2026-9999');

// 2.2 Kiểm tra xung đột khung giờ của bác sĩ trước khi đặt (index doctorId + appointmentDate + timeSlot)
showResult('2.2 Lịch hẹn còn hiệu lực của bác sĩ usr-doc-01 hôm nay',
  db.appointments.find(
    { doctorId: 'usr-doc-01', appointmentDate: today, status: { $in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] } },
    { appointmentCode: 1, patientName: 1, timeSlot: 1, status: 1 }
  ).sort({ timeSlot: 1 })
);

// 2.3 $lookup: Lịch hẹn kèm tiền sử dị ứng và nhóm máu từ collection patients
showResult('2.3 Chi tiết lịch hẹn JOIN thông tin y tế bệnh nhân ($lookup)',
  db.appointments.aggregate([
    { $match: { appointmentCode: 'LH-2026-9999' } },
    { $lookup: { from: 'patients', localField: 'patientId', foreignField: '_id', as: 'patientDetails' } },
    { $unwind: '$patientDetails' },
    {
      $project: {
        appointmentCode: 1, patientName: 1, doctorName: 1, appointmentDate: 1, timeSlot: 1,
        bloodType: '$patientDetails.bloodType',
        allergies: '$patientDetails.allergies',
        phone: '$patientDetails.phone',
      },
    },
  ])
);

// 2.4 Đổi lịch và hủy lịch có điều kiện trạng thái; cả hai bản ghi đều là dữ liệu demo.
showResult('2.4 Đổi ngày/giờ lịch hẹn còn hiệu lực',
  db.appointments.updateOne(
    { _id: DEMO.appointmentId, status: { $in: ['PENDING', 'CONFIRMED'] } },
    { $set: { appointmentDate: today, timeSlot: '09:00 - 09:30', updatedAt: nowIso() } }
  )
);
db.appointments.insertOne({
  _id: DEMO.cancelledAppointmentId,
  appointmentCode: 'LH-SCRIPT-CANCEL', patientId: DEMO.patientId, patientName: 'Đặng Hoàng Long',
  doctorId: 'usr-doc-01', doctorName: 'TS.BS Trần Minh Hoàng', appointmentDate: today,
  timeSlot: '09:30 - 10:00', status: 'CONFIRMED', createdAt: nowIso(), _class: 'vn.clinic.model.Appointment',
});
showResult('2.5 Hủy lịch chưa check-in (CONFIRMED -> CANCELLED)',
  db.appointments.updateOne(
    { _id: DEMO.cancelledAppointmentId, status: { $in: ['PENDING', 'CONFIRMED'] } },
    { $set: { status: 'CANCELLED', updatedAt: nowIso() } }
  )
);

// ==============================================================================================
// PHÂN HỆ 3: CẤP SỐ THỨ TỰ & HÀNG ĐỢI (collection: queue_tickets – model QueueTicket)
// status: WAITING | IN_PROGRESS | WAITING_RESULTS | RESULTS_READY | COMPLETED | SKIPPED
// priority: NORMAL | PRIORITY | EMERGENCY. Số thứ tự thật do Redis INCR counter:ticket:A:{ngày} cấp.
// ==============================================================================================
printHeader('FEATURE 3', 'QUẢN LÝ CẤP SỐ & HÀNG ĐỢI KHÁM (QUEUE TICKETS)');

// 3.1 Tiếp đón theo lịch hẹn: cấp phiếu và chuyển lịch hẹn sang CHECKED_IN (như POST /api/reception/checkin)
db.queue_tickets.insertOne({
  _id: DEMO.ticketId,
  ticketNumber: 'A-108',
  patientId: DEMO.patientId,
  patientCode: 'BN-2026-9999',
  patientName: 'Đặng Hoàng Long',
  gender: 'NAM',
  yearOfBirth: 1992,
  phone: '0912345678',
  status: 'WAITING',
  priority: 'NORMAL',
  roomName: 'Phòng Khám Nội 101',
  doctorId: 'usr-doc-01',
  doctorName: 'TS.BS Trần Minh Hoàng',
  estimatedTime: '08:45',
  checkinTime: nowIso(),
  appointmentId: DEMO.appointmentId,
  sortOrder: 108.0,
  _class: 'vn.clinic.model.QueueTicket',
});
db.appointments.updateOne({ _id: DEMO.appointmentId }, { $set: { status: 'CHECKED_IN' } });
print('[3.1 INSERT] Đã cấp số A-108 – Phòng Khám Nội 101, lịch hẹn chuyển CHECKED_IN');

// 3.2 Danh sách chờ của phòng khám theo thứ tự gọi (index status + roomName + sortOrder)
showResult('3.2 Thứ tự gọi khám Phòng Khám Nội 101 (sortOrder tăng dần)',
  db.queue_tickets.find(
    { roomName: 'Phòng Khám Nội 101', status: 'WAITING' },
    { ticketNumber: 1, patientName: 1, priority: 1, sortOrder: 1, estimatedTime: 1 }
  ).sort({ sortOrder: 1 }).limit(5)
);

// 3.3 Bác sĩ gọi vào khám: chỉ chuyển WAITING -> IN_PROGRESS (điều kiện trong filter chống chuyển ngược)
showResult('3.3 Gọi bệnh nhân vào khám (WAITING -> IN_PROGRESS)',
  db.queue_tickets.updateOne({ _id: DEMO.ticketId, status: 'WAITING' }, { $set: { status: 'IN_PROGRESS' } })
);
// 3.4 Luồng cận lâm sàng và hoàn tất khám; cập nhật có điều kiện để chống nhảy trạng thái.
showResult('3.4 Chuyển sang chờ kết quả (IN_PROGRESS -> WAITING_RESULTS)',
  db.queue_tickets.updateOne({ _id: DEMO.ticketId, status: 'IN_PROGRESS' }, { $set: { status: 'WAITING_RESULTS' } })
);
showResult('3.5 Nhận kết quả (WAITING_RESULTS -> RESULTS_READY)',
  db.queue_tickets.updateOne({ _id: DEMO.ticketId, status: 'WAITING_RESULTS' },
    { $set: { status: 'RESULTS_READY' } })
);
showResult('3.6 Hoàn tất phiếu (RESULTS_READY -> COMPLETED)',
  db.queue_tickets.updateOne({ _id: DEMO.ticketId, status: 'RESULTS_READY' },
    { $set: { status: 'COMPLETED' } })
);

// ==============================================================================================
// PHÂN HỆ 4: BỆNH ÁN ĐIỆN TỬ EMR & KÊ ĐƠN (collection: medical_records – model MedicalRecord)
// ==============================================================================================
printHeader('FEATURE 4', 'BỆNH ÁN ĐIỆN TỬ EMR & KÊ ĐƠN THUỐC (MEDICAL RECORDS)');

// Thuốc kê lấy từ kho để có drugId/code thật (giống bàn làm việc bác sĩ)
const amlor = db.pharmacy_drugs.findOne({ code: 'AML05' });
const plavix = db.pharmacy_drugs.findOne({ code: 'PLA75' });

// 4.1 Lưu bệnh án nhiều tầng lồng nhau: sinh hiệu, chẩn đoán ICD-10, dịch vụ, đơn thuốc (như POST /api/records)
db.medical_records.insertOne({
  _id: DEMO.recordId,
  visitCode: 'EMR-2026-9999',
  visitId: 'VISIT-A-108',
  patientId: DEMO.patientId,
  patientCode: 'BN-2026-9999',
  patientName: 'Đặng Hoàng Long',
  patientGender: 'NAM',
  patientDob: '1992-08-15',
  department: 'Khoa Tim Mạch',
  doctorName: 'TS.BS Trần Minh Hoàng',
  doctorTitle: 'TS.BS',
  roomName: 'Phòng khám Nội 101',
  visitDate: today,
  chiefComplaint: 'Tái khám tăng huyết áp',
  clinicalSymptoms: 'Hồi hộp, thỉnh thoảng đau thắt ngực nhẹ khi vận động',
  allergies: ['Aspirin', 'NSAIDs'],
  vitals: { bloodPressure: '135/85 mmHg', heartRate: 78, temperature: 36.8, weight: 68.0, height: 172.0, bmi: 23.0, spo2: 98.0 },
  diagnoses: [
    { code: 'I10', nameVi: 'Tăng huyết áp vô căn (nguyên phát)', isPrimary: true },
    { code: 'E78.0', nameVi: 'Tăng cholesterol máu thuần túy', isPrimary: false },
  ],
  services: [
    { category: 'XÉT NGHIỆM', name: 'Bộ mỡ máu toàn phần (Cholesterol, Triglyceride, HDL, LDL)', result: 'LDL 4.1 mmol/L', price: 200000.0, status: 'COMPLETED' },
    { category: 'CẬN LÂM SÀNG', name: 'Điện tâm đồ vi tính 12 chuyển đạo (ECG)', result: 'Nhịp xoang đều', price: 100000.0, status: 'COMPLETED' },
  ],
  prescriptions: [
    { drugId: amlor ? amlor._id : null, code: 'AML05', name: 'Amlor 5mg', strength: '5mg', dosage: '1 viên/ngày buổi sáng', quantity: 1, unit: 'Hộp 30 viên', instructions: 'Uống sau ăn sáng' },
    { drugId: plavix ? plavix._id : null, code: 'PLA75', name: 'Plavix 75mg', strength: '75mg', dosage: '1 viên/ngày', quantity: 1, unit: 'Hộp 30 viên', instructions: 'Uống sau ăn trưa' },
  ],
  doctorAdvice: 'Hạn chế ăn mặn, tập thể dục nhẹ, đo huyết áp tại nhà mỗi sáng',
  followUpDays: 30,
  isLocked: false,
  version: 1,
  createdAt: nowIso(),
  updatedAt: nowIso(),
  _class: 'vn.clinic.model.MedicalRecord',
});
print('[4.1 INSERT] Đã lưu bệnh án điện tử: EMR-2026-9999');

// 4.2 Bệnh án có chẩn đoán I10 (truy vấn vào mảng lồng, dùng index 'diagnoses.code')
showResult('4.2 Lọc bệnh án có chẩn đoán I10 (Tăng huyết áp)',
  db.medical_records.find(
    { 'diagnoses.code': 'I10' },
    { visitCode: 1, patientName: 1, doctorName: 1, visitDate: 1, 'diagnoses.nameVi': 1 }
  ).sort({ visitDate: -1 }).limit(3)
);

// 4.3 Khóa bệnh án khi khám xong (PATCH /api/records/{id}/lock). Filter isLocked:false để chỉ khóa một lần.
showResult('4.3 Khóa bệnh án',
  db.medical_records.updateOne({ _id: DEMO.recordId, isLocked: false }, { $set: { isLocked: true, updatedAt: nowIso() } })
);

// 4.4 Bệnh án đã khóa thì không được sửa: cập nhật có điều kiện isLocked:false -> matchedCount = 0
showResult('4.4 Thử sửa chẩn đoán trên bệnh án đã khóa (kỳ vọng matchedCount: 0)',
  db.medical_records.updateOne(
    { _id: DEMO.recordId, isLocked: false },
    { $set: { 'diagnoses.0.code': 'I11' } }
  )
);

// ==============================================================================================
// PHÂN HỆ 5: HÓA ĐƠN VIỆN PHÍ & THU NGÂN (collection: bills – model Bill)
// paymentStatus: UNPAID | PENDING_CONFIRMATION | PAID | CANCELLED; paymentMethod: CASH | VIETQR
// items[].type: CONSULTATION | SERVICE | MEDICINE
// ==============================================================================================
printHeader('FEATURE 5', 'QUẢN LÝ VIỆN PHÍ & SỔ THU NGÂN (BILLS)');

// 5.1 Hóa đơn lập từ bệnh án đã khóa (backend tự lập khi khóa bệnh án): phí khám + dịch vụ + thuốc trong kho
// Giá lưu Decimal128 -> đổi sang số bằng toString() (Number(Decimal128) cho NaN trong mongosh)
const toNumber = (dec) => (dec === null || dec === undefined ? 0 : parseFloat(dec.toString()));
const consultation = db.medical_services.findOne({ serviceCode: 'KB-TIMMACH' });
const consultationFee = consultation ? toNumber(consultation.price) : 200000;
const priceOf = (drug) => (drug ? toNumber(drug.salePrice) : 0);
const billItems = [
  { _id: 'bi-1', type: 'CONSULTATION', name: 'Khám Chuyên Khoa Tim Mạch', unit: 'Lượt', quantity: 1, unitPrice: consultationFee, amount: consultationFee },
  { _id: 'bi-2', type: 'SERVICE', name: 'Bộ mỡ máu toàn phần (Cholesterol, Triglyceride, HDL, LDL)', unit: 'Lần', quantity: 1, unitPrice: 200000.0, amount: 200000.0 },
  { _id: 'bi-3', type: 'SERVICE', name: 'Điện tâm đồ vi tính 12 chuyển đạo (ECG)', unit: 'Lần', quantity: 1, unitPrice: 100000.0, amount: 100000.0 },
  { _id: 'bi-4', type: 'MEDICINE', name: 'Amlor 5mg', unit: 'Hộp 30 viên', quantity: 1, unitPrice: priceOf(amlor), amount: priceOf(amlor), drugId: amlor ? amlor._id : null },
  { _id: 'bi-5', type: 'MEDICINE', name: 'Plavix 75mg', unit: 'Hộp 30 viên', quantity: 1, unitPrice: priceOf(plavix), amount: priceOf(plavix), drugId: plavix ? plavix._id : null },
];
const sumOf = (type) => billItems.filter((i) => i.type === type).reduce((s, i) => s + i.amount, 0);
const totalAmount = billItems.reduce((s, i) => s + i.amount, 0);
db.bills.insertOne({
  _id: DEMO.billId,
  billCode: 'HD-2026-9999',
  visitId: 'VISIT-A-108',
  recordId: DEMO.recordId,
  ticketNumber: 'A-108',
  patientId: DEMO.patientId,
  patientCode: 'BN-2026-9999',
  patientName: 'Đặng Hoàng Long',
  phone: '0912345678',
  roomName: 'Phòng khám Nội 101',
  doctorName: 'TS.BS Trần Minh Hoàng',
  items: billItems,
  consultationFee: sumOf('CONSULTATION'),
  serviceFee: sumOf('SERVICE'),
  medicineFee: sumOf('MEDICINE'),
  discountAmount: 0.0,
  totalAmount: totalAmount,
  paymentStatus: 'UNPAID',
  stockDeducted: false,
  notes: 'Lập tự động khi khóa bệnh án EMR-2026-9999',
  createdAt: nowIso(),
  updatedAt: nowIso(),
  _class: 'vn.clinic.model.Bill',
});
print(`[5.1 INSERT] Đã lập hóa đơn HD-2026-9999, tổng ${totalAmount} đ`);

// 5.2 Thu tiền mặt (POST /api/billing/{id}/pay-cash): chỉ thu khi UNPAID – chống thu trùng
const cashReceived = Math.ceil(totalAmount / 100000) * 100000;
showResult('5.2 Thanh toán tiền mặt (lần 1: modifiedCount 1)',
  db.bills.updateOne(
    { _id: DEMO.billId, paymentStatus: 'UNPAID' },
    {
      $set: {
        paymentStatus: 'PAID', paymentMethod: 'CASH', cashReceived: cashReceived,
        cashChange: cashReceived - totalAmount, cashierName: 'Lê Thu Hà', paidAt: nowIso(), updatedAt: nowIso(),
      },
    }
  )
);
showResult('5.2b Thanh toán lại hóa đơn đã thu (kỳ vọng matchedCount: 0)',
  db.bills.updateOne({ _id: DEMO.billId, paymentStatus: 'UNPAID' }, { $set: { paymentStatus: 'PAID' } })
);

// 5.3 Sổ thu ngân hôm nay (dữ liệu cho file Excel): hóa đơn PAID có paidAt trong ngày (chuỗi ISO so sánh được)
showResult('5.3 Sổ thu ngân – hóa đơn đã thu hôm nay',
  db.bills.find(
    { paymentStatus: 'PAID', paidAt: { $gte: today } },
    { billCode: 1, patientName: 1, totalAmount: 1, paymentMethod: 1, cashierName: 1, paidAt: 1 }
  ).sort({ paidAt: -1 }).limit(10)
);

// 5.4 Thống kê doanh thu theo trạng thái thanh toán ($group trên totalAmount)
showResult('5.4 Số hóa đơn và tổng tiền theo trạng thái thanh toán',
  db.bills.aggregate([
    { $group: { _id: '$paymentStatus', tongSoHoaDon: { $sum: 1 }, tongTien: { $sum: '$totalAmount' } } },
    { $sort: { tongTien: -1 } },
  ])
);

// 5.5 Cơ cấu doanh thu đã thu theo loại khoản ($unwind items)
showResult('5.5 Doanh thu đã thu theo loại khoản (khám / dịch vụ / thuốc)',
  db.bills.aggregate([
    { $match: { paymentStatus: 'PAID' } },
    { $unwind: '$items' },
    { $group: { _id: '$items.type', tongTien: { $sum: '$items.amount' }, soDong: { $sum: 1 } } },
    { $sort: { tongTien: -1 } },
  ])
);

// ==============================================================================================
// PHÂN HỆ 6: KHO DƯỢC & CẢNH BÁO TỒN KHO (collections: pharmacy_drugs, stock_transactions)
// Tồn kho tính theo đơn vị đóng gói (unit, ví dụ "Hộp 30 viên"); giá lưu Decimal128.
// ==============================================================================================
printHeader('FEATURE 6', 'QUẢN LÝ KHO DƯỢC & CẢNH BÁO TỒN KHO (PHARMACY)');

// 6.1 Web /drugs/critical-stock dùng ngưỡng cố định <= 10, chỉ thuốc ACTIVE.
showResult('6.1 Cảnh báo tồn kho nguy cấp (ACTIVE, stockQuantity <= 10)',
  db.pharmacy_drugs.find(
    { status: 'ACTIVE', stockQuantity: { $lte: 10 } },
    { code: 1, name: 1, stockQuantity: 1, minAlertThreshold: 1, unit: 1, expiryDate: 1 }
  ).sort({ stockQuantity: 1 })
);

// 6.1b Web /drugs/low-stock?threshold=30: mặc định 30, chỉ thuốc ACTIVE.
showResult('6.1b Cảnh báo thuốc tồn thấp (ngưỡng web mặc định 30)',
  db.pharmacy_drugs.find({ status: 'ACTIVE', stockQuantity: { $lte: 30 } },
    { code: 1, name: 1, stockQuantity: 1, minAlertThreshold: 1, unit: 1 })
    .sort({ stockQuantity: 1 })
);

// 6.2 Xuất kho khi thu tiền xong: trừ nguyên tử, filter $gte chống âm kho, ghi phiếu giao dịch kho
const deduct = db.pharmacy_drugs.findOneAndUpdate(
  { code: 'AML05', status: 'ACTIVE', stockQuantity: { $gte: 1 } },
  { $inc: { stockQuantity: -1 }, $set: { updatedAt: new Date() } },
  { returnDocument: 'after' }
);
if (deduct) {
  db.stock_transactions.insertOne({
    _id: DEMO.stockTxId,
    drugId: deduct._id,
    drugName: deduct.name,
    type: 'PRESCRIPTION_DISPENSE',
    quantityChange: -1,
    balanceAfter: deduct.stockQuantity,
    reason: 'Xuất bán theo hóa đơn HD-2026-9999',
    batchNumber: deduct.batchNumber,
    performedBy: 'Lê Thu Hà',
    timestamp: new Date(),
    _class: 'vn.clinic.model.StockTransaction',
  });
  db.bills.updateOne({ _id: DEMO.billId }, { $set: { stockDeducted: true } });
  print(`[6.2 ATOMIC DECREMENT] Đã xuất 1 hộp Amlor 5mg, còn ${deduct.stockQuantity}`);
} else {
  print('[6.2] Không xuất được: Amlor 5mg hết hàng hoặc ngừng kinh doanh');
}

// 6.3 Lịch sử nhập/xuất của một thuốc (index drugId + timestamp)
showResult('6.3 Giao dịch kho gần nhất của Amlor 5mg',
  db.stock_transactions.find(
    { drugId: amlor ? amlor._id : 'DRUG-04' },
    { type: 1, quantityChange: 1, balanceAfter: 1, reason: 1, timestamp: 1 }
  ).sort({ timestamp: -1 }).limit(5)
);

// 6.4 Giá trị tồn kho theo nhà sản xuất ($multiply Decimal128 x số lượng)
showResult('6.4 Giá trị tồn kho (giá nhập) theo nhà sản xuất',
  db.pharmacy_drugs.aggregate([
    { $match: { status: 'ACTIVE' } },
    {
      $group: {
        _id: '$manufacturer',
        soMatHang: { $sum: 1 },
        tongSoLuongTon: { $sum: '$stockQuantity' },
        tongGiaTriTonKho: { $sum: { $multiply: ['$importPrice', '$stockQuantity'] } },
      },
    },
    { $sort: { tongGiaTriTonKho: -1 } },
  ])
);

// ==============================================================================================
// PHÂN HỆ 7: BÁO CÁO THỐNG KÊ ĐIỀU HÀNH (AGGREGATION PIPELINES)
// ==============================================================================================
printHeader('FEATURE 7', 'BÁO CÁO THỐNG KÊ ĐIỀU HÀNH PHÒNG KHÁM (AGGREGATION PIPELINES)');

// 7.1 Số lượt khám theo chuyên khoa (từ bệnh án)
showResult('7.1 Lượt khám theo chuyên khoa',
  db.medical_records.aggregate([
    { $group: { _id: '$department', soLuotKham: { $sum: 1 }, daKhoa: { $sum: { $cond: ['$isLocked', 1, 0] } } } },
    { $sort: { soLuotKham: -1 } },
  ])
);

// 7.2 Doanh thu đã thu theo phòng khám (từ hóa đơn PAID)
showResult('7.2 Doanh thu đã thu theo phòng khám',
  db.bills.aggregate([
    { $match: { paymentStatus: 'PAID' } },
    { $group: { _id: '$roomName', soHoaDon: { $sum: 1 }, doanhThu: { $sum: '$totalAmount' } } },
    { $sort: { doanhThu: -1 } },
  ])
);

// 7.3 Top 5 bệnh lý ICD-10 được chẩn đoán nhiều nhất ($unwind mảng diagnoses)
showResult('7.3 Top 5 mã bệnh ICD-10 phổ biến nhất',
  db.medical_records.aggregate([
    { $unwind: '$diagnoses' },
    { $group: { _id: { code: '$diagnoses.code', tenBenh: '$diagnoses.nameVi' }, soCaMac: { $sum: 1 } } },
    { $sort: { soCaMac: -1 } },
    { $limit: 5 },
  ])
);

// ==============================================================================================
// PHÂN HỆ 8 (NÂNG CAO - UC21 & UC24): DỰ BÁO NGÀY HẾT THUỐC & ĐỐI SOÁT VNPAY/TIỀN MẶT
// ==============================================================================================
printHeader('FEATURE 8', 'UC21 & UC24 – DỰ BÁO NGÀY HẾT THUỐC (DAYS OF SUPPLY) & ĐỐI SOÁT THANH TOÁN');

// 8.1 Khớp /drugs/stock-forecast?days=30: EXPORT + PRESCRIPTION_DISPENSE trong cửa sổ ngày.
showResult('8.1 Dự báo số ngày tồn kho còn đủ dùng theo tốc độ xuất kho 30 ngày',
  db.pharmacy_drugs.aggregate([
    { $match: { status: { $ne: 'DISCONTINUED' } } },
    { $addFields: { forecastCutoff: { $dateSubtract: { startDate: '$$NOW', unit: 'day', amount: 30 } } } },
    {
      $lookup: {
        from: 'stock_transactions',
        let: { did: '$_id', cutoff: '$forecastCutoff' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$drugId', '$$did'] },
                  { $in: ['$type', ['EXPORT', 'PRESCRIPTION_DISPENSE']] },
                  { $gte: ['$timestamp', '$$cutoff'] },
                ],
              },
            },
          },
          { $group: { _id: null, tongXuat: { $sum: { $abs: '$quantityChange' } }, soLanXuat: { $sum: 1 } } },
        ],
        as: 'exportStats',
      },
    },
    {
      $addFields: {
        exportedInWindow: { $ifNull: [{ $arrayElemAt: ['$exportStats.tongXuat', 0] }, 0] },
      },
    },
    {
      $addFields: {
        avgDailyUsage: { $round: [{ $divide: ['$exportedInWindow', 30] }, 2] },
        daysRemaining: { $cond: [{ $gt: ['$exportedInWindow', 0] },
          { $round: [{ $divide: [{ $multiply: ['$stockQuantity', 30] }, '$exportedInWindow'] }, 1] }, 999.0] },
      },
    },
    {
      $addFields: {
        riskLevel: {
          $switch: {
            branches: [
              { case: { $lte: ['$stockQuantity', 0] }, then: 'OUT_OF_STOCK' },
              { case: { $or: [{ $lte: ['$daysRemaining', 7] }, { $lte: ['$stockQuantity', 10] }] }, then: 'CRITICAL' },
              { case: { $or: [{ $lte: ['$daysRemaining', 14] }, { $lte: ['$stockQuantity', '$minAlertThreshold'] }] }, then: 'WARNING' },
            ],
            default: 'SAFE',
          },
        },
      },
    },
    {
      $project: {
        code: 1,
        name: 1,
        stockQuantity: 1,
        minAlertThreshold: 1,
        exportedInWindow: 1,
        avgDailyUsage: 1,
        daysRemaining: 1,
        riskLevel: 1,
      },
    },
    { $sort: { daysRemaining: 1, stockQuantity: 1 } },
  ])
);

// 8.2 Đối soát doanh thu theo phương thức (CASH vs VIETQR/VNPAY) & kiểm tra bất thường trừ kho
showResult('8.2 Đối soát doanh thu theo phương thức thanh toán (Tiền mặt vs VietQR)',
  db.bills.aggregate([
    { $match: { paymentStatus: 'PAID' } },
    {
      $group: {
        _id: {
          paymentMethod: '$paymentMethod',
        },
        soHoaDon: { $sum: 1 },
        tongDoanhThu: { $sum: '$totalAmount' },
        hoaDonChuaTruKho: {
          $sum: {
            $cond: [{ $and: [{ $gt: ['$medicineFee', 0] }, { $ne: ['$stockDeducted', true] }] }, 1, 0],
          },
        },
      },
    },
    { $sort: { tongDoanhThu: -1 } },
  ])
);

// ==============================================================================================
// PHÂN HỆ 9 (NÂNG CAO - UC08): NHẮC LỊCH TÁI KHÁM TỰ ĐỘNG TỪ HỒ SƠ BỆNH ÁN
// ==============================================================================================
printHeader('FEATURE 9', 'UC08 – PHÁT HIỆN BỆNH NHÂN ĐẾN HẠN TÁI KHÁM & TẠO THÔNG BÁO');

// 9.1 Khớp FollowUpReminderService: đã đến hạn, chưa có lịch mới, chưa gửi nhắc theo recordId.
showResult('9.1 Danh sách bệnh án có hẹn tái khám nhưng chưa có lịch hẹn sắp tới',
  db.medical_records.aggregate([
    { $match: { isLocked: true, followUpDays: { $gt: 0 }, visitDate: { $type: 'string' } } },
    {
      $addFields: {
        expectedFollowUpDate: {
          $dateToString: {
            format: '%Y-%m-%d',
            date: {
              $dateAdd: {
                startDate: { $dateFromString: { dateString: '$visitDate', format: '%Y-%m-%d' } },
                unit: 'day',
                amount: '$followUpDays',
              },
            },
          },
        },
      },
    },
    { $match: { expectedFollowUpDate: { $lte: today } } },
    {
      $lookup: {
        from: 'appointments',
        let: { pid: '$patientId', vdate: '$visitDate' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$patientId', '$$pid'] },
                  { $gt: ['$appointmentDate', '$$vdate'] },
                  { $in: ['$status', ['PENDING', 'CONFIRMED']] },
                ],
              },
            },
          },
        ],
        as: 'upcomingAppointments',
      },
    },
    { $match: { upcomingAppointments: { $size: 0 } } },
    {
      $lookup: {
        from: 'notifications',
        let: { pid: '$patientId', rid: '$_id' },
        pipeline: [
          { $match: { $expr: { $and: [
            { $eq: ['$userId', '$$pid'] }, { $eq: ['$referenceId', '$$rid'] }, { $eq: ['$type', 'APPOINTMENT'] },
          ] } } },
          { $limit: 1 },
        ],
        as: 'existingReminder',
      },
    },
    { $match: { existingReminder: { $size: 0 } } },
    {
      $project: {
        visitCode: 1,
        patientId: 1,
        patientName: 1,
        department: 1,
        doctorName: 1,
        visitDate: 1,
        followUpDays: 1,
        expectedFollowUpDate: 1,
      },
    },
    { $sort: { expectedFollowUpDate: 1 } },
  ])
);

// 9.2 Sinh thông báo nhắc tái khám mẫu vào collection notifications (UC08)
db.notifications.insertOne({
  _id: DEMO.notificationId,
  userId: 'usr-pat-01',
  title: 'Nhắc lịch tái khám định kỳ',
  content: 'Bạn sắp đến hạn tái khám theo chỉ định của bác sĩ. Vui lòng đặt lịch trước để được ưu tiên khung giờ.',
  type: 'APPOINTMENT',
  referenceId: 'REC-01',
  channel: 'IN_APP',
  isRead: false,
  readAt: null,
  createdAt: nowIso().slice(0, 16).replace('T', ' '),
  _class: 'vn.clinic.model.Notification',
});
showResult('9.2 Thông báo nhắc tái khám vừa tạo (demo)',
  db.notifications.findOne({ _id: DEMO.notificationId })
);

// ==============================================================================================
// PHÂN HỆ 10: LỊCH BÁC SĨ, DANH MỤC DỊCH VỤ, TÀI KHOẢN NHÂN VIÊN & THÔNG BÁO
// ==============================================================================================
printHeader('FEATURE 10', 'QUẢN TRỊ LỊCH, DANH MỤC, TÀI KHOẢN VÀ THÔNG BÁO');

// 10.1 Lịch làm việc còn hiệu lực của bác sĩ theo ngày (date lưu BSON Date).
const scheduleDay = new Date(`${today}T00:00:00+07:00`);
const scheduleNextDay = new Date(`${today}T00:00:00+07:00`);
scheduleNextDay.setUTCDate(scheduleNextDay.getUTCDate() + 1);
showResult('10.1 Lịch bác sĩ theo ngày và phòng khám',
  db.doctor_schedules.find(
    { doctorId: 'usr-doc-01', date: { $gte: scheduleDay, $lt: scheduleNextDay }, status: 'CONFIRMED' },
    { doctorName: 1, specialty: 1, roomName: 1, shift: 1, maxPatients: 1, bookedPatients: 1, status: 1 }
  ).sort({ shift: 1 })
);

// 10.2 Tra cứu danh mục dịch vụ đang mở và giá hiện hành.
showResult('10.2 Danh mục dịch vụ đang hoạt động',
  db.medical_services.find({ active: true }, { serviceCode: 1, serviceName: 1, category: 1, price: 1, unit: 1 })
    .sort({ category: 1, serviceName: 1 }).limit(10)
);

// 10.3 Danh sách nhân viên, trạng thái và quyền được cấp (không trả về trường mật khẩu).
showResult('10.3 Tài khoản nhân viên và quyền quản trị',
  db.staff_accounts.find({}, { username: 1, fullName: 1, role: 1, department: 1, status: 1, permissions: 1 })
    .sort({ role: 1, fullName: 1 }).limit(10)
);

// 10.4 Hộp thư thông báo: chưa đọc trước, mới nhất trước; dùng cho unread-count/mark-read.
showResult('10.4 Thông báo chưa đọc gần đây',
  db.notifications.find({ userId: 'usr-pat-01', isRead: false },
    { title: 1, content: 1, type: 1, referenceId: 1, createdAt: 1 })
    .sort({ createdAt: -1 }).limit(10)
);

// ==============================================================================================
// PHÂN HỆ 11: TRUY VẤN DANH SÁCH CỦA CÁC MÀN HÌNH WEB (FILTER / SEARCH / DETAIL)
// ==============================================================================================
printHeader('FEATURE 11', 'DANH SÁCH VÀ BỘ LỌC CÁC MÀN HÌNH WEB');

// 11.1 GET /api/admin/users?role=DOCTOR&q=Minh — chỉ lấy field được trả về DTO, bỏ password.
showResult('11.1 Danh sách tài khoản nhân viên theo vai trò và từ khóa',
  db.staff_accounts.find({ role: 'DOCTOR', $or: [
    { username: { $regex: 'Minh', $options: 'i' } }, { fullName: { $regex: 'Minh', $options: 'i' } },
    { email: { $regex: 'Minh', $options: 'i' } }, { phone: { $regex: 'Minh', $options: 'i' } },
    { _id: { $regex: 'Minh', $options: 'i' } }, { department: { $regex: 'Minh', $options: 'i' } },
  ] }, { password: 0 }).sort({ _id: -1 })
);

// 11.2 GET /api/patients?q=... — bộ lọc hồ sơ tiếp đón theo các trường backend hỗ trợ.
showResult('11.2 Danh sách bệnh nhân tìm theo tên/mã/SĐT/CCCD',
  db.patients.find({ $or: [
    { fullName: { $regex: 'Nguyễn', $options: 'i' } }, { patientCode: { $regex: 'Nguyễn', $options: 'i' } },
    { phone: { $regex: 'Nguyễn', $options: 'i' } }, { identityCardNumber: { $regex: 'Nguyễn', $options: 'i' } },
  ] }, { patientCode: 1, fullName: 1, dateOfBirth: 1, gender: 1, phone: 1, bloodType: 1, allergies: 1 })
    .sort({ fullName: 1 }).limit(20)
);

// 11.3 GET /api/appointments?date=&doctorId=&status=&patientId=&q= — các tiêu chí kết hợp AND.
showResult('11.3 Danh sách lịch hẹn theo ngày/bác sĩ/trạng thái và từ khóa',
  db.appointments.find({ appointmentDate: today, doctorId: 'usr-doc-01', status: 'CONFIRMED',
    $or: [ { patientName: { $regex: 'Long', $options: 'i' } }, { phone: { $regex: 'Long', $options: 'i' } },
      { appointmentCode: { $regex: 'Long', $options: 'i' } }, { patientCode: { $regex: 'Long', $options: 'i' } } ]
  }).sort({ appointmentDate: -1, timeSlot: 1 })
);

// 11.4 GET /api/billing?search=&status=UNPAID — đúng các trường tìm trong BillingServiceImpl.
showResult('11.4 Danh sách hóa đơn chưa thu theo từ khóa bệnh nhân/mã phiếu',
  db.bills.find({ paymentStatus: 'UNPAID', $or: [
    { billCode: { $regex: 'BN-', $options: 'i' } }, { patientName: { $regex: 'BN-', $options: 'i' } },
    { patientCode: { $regex: 'BN-', $options: 'i' } }, { phone: { $regex: 'BN-', $options: 'i' } },
    { ticketNumber: { $regex: 'BN-', $options: 'i' } },
  ] }).sort({ createdAt: -1 })
);

// 11.5 GET /api/admin/pharmacy/drugs?q=&status=ACTIVE; mã/tên/hoạt chất/nhà sản xuất.
showResult('11.5 Danh sách thuốc ACTIVE tìm theo mã/tên/hoạt chất/nhà sản xuất',
  db.pharmacy_drugs.find({ status: 'ACTIVE', $or: [
    { code: { $regex: 'Amlor', $options: 'i' } }, { name: { $regex: 'Amlor', $options: 'i' } },
    { activeIngredient: { $regex: 'Amlor', $options: 'i' } }, { manufacturer: { $regex: 'Amlor', $options: 'i' } },
  ] }).sort({ _id: 1 })
);

// 11.6 GET /api/admin/schedules?date=&doctorId=&shift=.
showResult('11.6 Danh sách ca trực theo ngày/bác sĩ/ca',
  db.doctor_schedules.find({ doctorId: 'usr-doc-01', shift: 'MORNING', date: { $gte: scheduleDay, $lt: scheduleNextDay } })
    .sort({ date: 1, doctorName: 1 })
);

// 11.7 GET /api/records/patient/{id}?keyword=&department=&year=; keyword khớp đúng các trường repository.
showResult('11.7 Lịch sử EMR bệnh nhân theo khoa/năm/từ khóa',
  db.medical_records.find({ $or: [{ patientId: 'usr-pat-01' }, { patientCode: 'usr-pat-01' }],
    department: { $regex: '^Khoa Tim Mạch$', $options: 'i' }, visitDate: { $regex: '^2026' },
    $and: [{ $or: [ { doctorName: { $regex: 'Minh', $options: 'i' } }, { department: { $regex: 'Minh', $options: 'i' } },
      { 'diagnoses.nameVi': { $regex: 'Minh', $options: 'i' } }, { 'diagnoses.code': { $regex: 'Minh', $options: 'i' } },
      { 'prescriptions.name': { $regex: 'Minh', $options: 'i' } } ] }]
  }).sort({ visitDate: -1 })
);

// 11.8 GET /api/records/clinical-orders?roomName=&status=PENDING; mỗi phần tử là services[] lồng trong EMR.
showResult('11.8 Chỉ định cận lâm sàng đang chờ theo phòng',
  db.medical_records.aggregate([
    { $unwind: { path: '$services', includeArrayIndex: 'serviceIndex' } },
    { $lookup: { from: 'medical_services', localField: 'services.name', foreignField: 'serviceName', as: 'serviceCatalog' } },
    { $addFields: { resolvedRoom: { $ifNull: [
      '$services.roomName',
      { $ifNull: [
        { $arrayElemAt: ['$serviceCatalog.roomName', 0] },
        { $switch: { branches: [
          { case: { $regexMatch: { input: { $ifNull: ['$services.name', ''] }, regex: 'siêu âm|x-quang|nội soi', options: 'i' } }, then: 'Phòng Chẩn Đoán Hình Ảnh' },
          { case: { $regexMatch: { input: { $ifNull: ['$services.name', ''] }, regex: 'điện tâm đồ|ecg', options: 'i' } }, then: 'Phòng Thăm Dò Chức Năng' },
        ], default: 'Phòng Xét Nghiệm' } },
      ] },
    ] } } },
    { $match: { 'services.status': { $in: [null, 'PENDING'] }, resolvedRoom: { $regex: 'Xét nghiệm', $options: 'i' } } },
    { $project: { visitCode: 1, patientId: 1, patientName: 1, doctorName: 1, visitDate: 1, serviceIndex: 1,
      serviceName: '$services.name', roomName: '$resolvedRoom', status: { $ifNull: ['$services.status', 'PENDING'] } } },
    { $sort: { visitDate: -1 } },
  ])
);

// 11.9 GET /api/records/icd10?q=... — tìm theo mã hoặc tên bệnh (repository ICD-10).
showResult('11.9 Tra cứu danh mục ICD-10 theo mã/tên',
  db.icd10_codes.find({ $or: [ { code: { $regex: '^I10', $options: 'i' } },
    { nameVi: { $regex: 'tăng huyết áp', $options: 'i' } }, { nameEn: { $regex: 'hypertension', $options: 'i' } } ] })
    .limit(20)
);

// 11.10 GET /api/notifications?userId=&isRead=&type= và summary/unread-count.
showResult('11.10 Tóm tắt tổng/số chưa đọc và danh sách theo loại',
  db.notifications.aggregate([
    { $match: { userId: 'usr-pat-01' } },
    { $facet: {
      summary: [{ $group: { _id: null, total: { $sum: 1 }, unreadCount: { $sum: { $cond: [{ $eq: ['$isRead', false] }, 1, 0] } } } }],
      unreadAppointments: [{ $match: { isRead: false, type: 'APPOINTMENT' } }, { $sort: { createdAt: -1 } }, { $limit: 20 }],
    } },
  ])
);

// 11.11 GET /api/queue?roomName=&status=&priority=&date=; board chỉ phát thông tin đã che mã BN.
showResult('11.11 Danh sách queue theo phòng/trạng thái/ưu tiên/ngày',
  db.queue_tickets.find({ roomName: 'Phòng Khám Nội 101', status: 'WAITING', priority: 'NORMAL',
    checkinTime: { $regex: `^${today}` } },
    { ticketNumber: 1, patientCode: 1, patientName: 1, roomName: 1, doctorName: 1, status: 1, priority: 1, sortOrder: 1 })
    .sort({ sortOrder: 1 })
);
showResult('11.11b Payload bảng gọi số công khai (mã bệnh nhân che, không lấy tên/SĐT)',
  db.queue_tickets.aggregate([
    { $match: { checkinTime: { $regex: `^${today}` } } },
    { $project: { roomName: 1, ticketNumber: 1, estimatedTime: 1, priority: 1, status: 1,
      patientCodeHidden: { $concat: ['BN-***', { $substrCP: [{ $ifNull: ['$patientCode', ''] },
        { $max: [0, { $subtract: [{ $strLenCP: { $ifNull: ['$patientCode', ''] } }, 2] }] }, 2] }] } } },
    { $sort: { roomName: 1, ticketNumber: 1 } },
  ])
);

// 11.12 Lịch sử hồ sơ bệnh nhân trên /api/patients/{id}/history (appointments, EMR, bills).
showResult('11.12 Lịch sử tổng hợp lịch hẹn, bệnh án và hóa đơn của bệnh nhân', {
  appointments: db.appointments.find({ patientId: 'usr-pat-01' }).sort({ appointmentDate: -1 }).limit(10).toArray(),
  records: db.medical_records.find({ patientId: 'usr-pat-01' }).sort({ visitDate: -1 }).limit(10).toArray(),
  bills: db.bills.find({ patientId: 'usr-pat-01' }).sort({ createdAt: -1 }).limit(10).toArray(),
});

// 11.13 Hồ sơ tài khoản bệnh nhân: trạng thái LOCKED/ACTIVE, không trả password.
showResult('11.13 Danh sách tài khoản cổng bệnh nhân theo trạng thái',
  db.patients.find({ status: 'LOCKED' }, { password: 0 }).sort({ fullName: 1 })
);

// 11.14 Hồ sơ cá nhân (profile/me), chọn field hiển thị và loại bỏ password.
showResult('11.14 Hồ sơ cá nhân bệnh nhân',
  db.patients.findOne({ _id: 'usr-pat-01' }, { password: 0 })
);

// 11.15 Tổng hợp vai trò/trạng thái/quyền đang gán cho nhân viên; metadata RBAC chuẩn
// ở /api/admin/users/roles-permissions do Java Permission enum cung cấp, không lưu trong CSDL.
showResult('11.15 Thống kê tài khoản nhân viên theo role/status',
  db.staff_accounts.aggregate([
    { $group: { _id: { role: '$role', status: '$status' }, accountCount: { $sum: 1 },
      permissionAssignments: { $sum: { $size: { $ifNull: ['$permissions', []] } } } } },
    { $sort: { '_id.role': 1, '_id.status': 1 } },
  ])
);

// 11.16 GET /api/queue/summary đếm toàn bộ phiếu hiện có (không giới hạn ngày).
showResult('11.16 Thống kê tổng hàng đợi',
  db.queue_tickets.aggregate([
    { $group: { _id: null, totalTickets: { $sum: 1 },
      waitingCount: { $sum: { $cond: [{ $eq: ['$status', 'WAITING'] }, 1, 0] } },
      inProgressCount: { $sum: { $cond: [{ $eq: ['$status', 'IN_PROGRESS'] }, 1, 0] } },
      completedCount: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } } } },
  ])
);

// 11.17 /api/appointments/doctors: bác sĩ active và dịch vụ khám tương ứng theo khoa.
// Khóa giữ chỗ hiện hành được Redis quản lý và được truy vấn ở queries_by_feature.redis.
showResult('11.17 Bác sĩ được phép đặt lịch và dịch vụ khám theo khoa',
  db.staff_accounts.aggregate([
    { $match: { role: 'DOCTOR', status: 'ACTIVE' } },
    { $match: { department: { $not: { $regex: 'cận lâm sàng', $options: 'i' } }, username: { $ne: 'bs_cls' } } },
    { $lookup: { from: 'doctor_schedules', localField: '_id', foreignField: 'doctorId', as: 'doctorSchedules' } },
    { $lookup: { from: 'medical_services', let: { department: '$department' }, pipeline: [
      { $match: { $expr: { $and: [ { $eq: ['$active', true] }, { $eq: ['$category', 'KHÁM BỆNH'] },
        { $regexMatch: { input: { $ifNull: ['$serviceName', ''] }, regex: { $ifNull: ['$$department', ''] }, options: 'i' } } ] } } },
      { $limit: 1 },
    ], as: 'consultationService' } },
    { $project: { fullName: 1, title: 1, department: 1, status: 1,
      roomName: { $ifNull: [{ $arrayElemAt: ['$doctorSchedules.roomName', 0] }, { $switch: { branches: [
        { case: { $regexMatch: { input: { $ifNull: ['$department', ''] }, regex: 'tim', options: 'i' } }, then: 'Phòng Khám Nội 101' },
        { case: { $regexMatch: { input: { $ifNull: ['$department', ''] }, regex: 'nội', options: 'i' } }, then: 'Phòng Khám Nội 102' },
        { case: { $regexMatch: { input: { $ifNull: ['$department', ''] }, regex: 'tiêu', options: 'i' } }, then: 'Phòng Khám Tiêu Hóa 202' },
        { case: { $regexMatch: { input: { $ifNull: ['$department', ''] }, regex: 'tai mũi họng', options: 'i' } }, then: 'Phòng Tai Mũi Họng 104' },
      ], default: 'Phòng Khám Nội 101' } }] },
      serviceCode: { $ifNull: [{ $arrayElemAt: ['$consultationService.serviceCode', 0] }, 'KB-NOITQ'] },
      basePrice: { $ifNull: [{ $arrayElemAt: ['$consultationService.price', 0] }, NumberDecimal('150000')] } } },
    { $sort: { _id: 1 } },
  ])
);

// 11.18 GET /api/records/doctor/me — chỉ hồ sơ đã khóa thuộc bác sĩ đang đăng nhập.
showResult('11.18 Bệnh án đã ký của bác sĩ',
  db.medical_records.find({ isLocked: true, doctorName: 'TS.BS Trần Minh Hoàng' })
    .sort({ visitDate: -1 }).limit(20)
);

// 11.19 GET /api/reception/tickets/{id}/print — dữ liệu cần in phiếu, không gồm trường nhạy cảm.
showResult('11.19 Dữ liệu phiếu tiếp đón để in',
  db.queue_tickets.findOne({ _id: DEMO.ticketId },
    { ticketNumber: 1, patientCode: 1, patientName: 1, roomName: 1, doctorName: 1, estimatedTime: 1, checkinTime: 1, priority: 1 })
);

// 11.20 GET /api/queue/patient/{id}/active và /ticket/{ticketNumber}/track.
showResult('11.20 Lượt queue hiện hành của bệnh nhân hoặc mã phiếu',
  db.queue_tickets.find({ $or: [{ patientId: 'usr-pat-01' }, { ticketNumber: 'A-014' }],
    status: { $in: ['WAITING', 'IN_PROGRESS', 'WAITING_RESULTS', 'RESULTS_READY'] } })
    .sort({ checkinTime: -1 }).limit(10)
);

// 11.21 Tra cứu lịch hẹn trực tiếp theo mã hẹn hoặc toàn bộ lịch của một bệnh nhân.
showResult('11.21 Lịch hẹn theo mã/lịch sử bệnh nhân', {
  byAppointmentCode: db.appointments.findOne({ appointmentCode: 'LH-2026-0001' }),
  byPatient: db.appointments.find({ patientId: 'usr-pat-01' }).sort({ appointmentDate: -1 }).toArray(),
});

// 11.22 Tra cứu hóa đơn theo mã hóa đơn, như GET /api/billing/code/{billCode}.
showResult('11.22 Tra cứu hóa đơn theo mã',
  db.bills.findOne({ billCode: 'HD-2026-0001' })
);

// 11.23 Tra cứu EMR theo visitCode hoặc visitId (hai khóa tra cứu riêng của API).
showResult('11.23 Tra cứu EMR theo mã lượt khám hoặc visitId', {
  byVisitCode: db.medical_records.findOne({ visitCode: 'EMR-2026-1105' }),
  byVisitId: db.medical_records.findOne({ visitId: 'VISIT-A-014' }),
});

// 11.24 Dữ liệu CSDL dùng để dựng /api/appointments/slots và /nearest-available.
// Backend tạo slot 15 phút, xét giao nhau thời gian, bác sĩ và phòng; Redis lock được đọc ở mục Redis 1.
const sharedRoomDoctorIds = db.doctor_schedules.distinct('doctorId', {
  date: { $gte: scheduleDay, $lt: scheduleNextDay }, roomName: 'Phòng Khám Nội 101',
});
const occupancyDoctorIds = [...new Set(['usr-doc-01', ...sharedRoomDoctorIds])];
showResult('11.24 Lịch hẹn còn hiệu lực có thể làm kín slot bác sĩ/phòng trong ngày',
  db.appointments.find({ appointmentDate: today, status: { $ne: 'CANCELLED' }, doctorId: { $in: occupancyDoctorIds } },
    { appointmentCode: 1, doctorId: 1, doctorName: 1, appointmentDate: 1, timeSlot: 1, status: 1, roomName: 1 })
    .sort({ timeSlot: 1 })
);

// 11.25 Toàn bộ danh mục dịch vụ y tế (GET /api/admin/services) gồm cả dịch vụ đang mở và tạm ngưng, phân nhóm theo category.
showResult('11.25 Toàn bộ danh mục dịch vụ y tế & phòng thực hiện',
  db.medical_services.find({}, { serviceCode: 1, serviceName: 1, category: 1, roomName: 1, price: 1, unit: 1, active: 1 })
    .sort({ category: 1, serviceCode: 1 })
);

// 11.26 Toàn bộ danh mục ICD-10 & kiểm tra danh mục thuốc kèm hạn sử dụng (hết hạn / sắp hết hạn trong 30 ngày).
const in30Days = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
showResult('11.26 Toàn bộ danh mục ICD-10 & thuốc có HSD hết hạn hoặc sắp hết hạn (<= 30 ngày)',
  {
    icd10All: db.icd10_codes.find({}, { code: 1, nameVi: 1, nameEn: 1, group: 1 }).sort({ code: 1 }).toArray(),
    drugsAllCount: db.pharmacy_drugs.countDocuments(),
    expiringOrExpiredDrugs: db.pharmacy_drugs.find(
      { expiryDate: { $lte: in30Days } },
      { code: 1, name: 1, batchNumber: 1, expiryDate: 1, stockQuantity: 1, status: 1 }
    ).sort({ expiryDate: 1 }).toArray(),
  }
);

// 11.27 Toàn bộ tài khoản nhân viên, tài khoản bệnh nhân (ẩn password) & tổng quan toàn bộ lịch hẹn theo trạng thái.
showResult('11.27 Danh sách toàn bộ tài khoản & tổng quan lịch hẹn toàn hệ thống',
  {
    staffAccounts: db.staff_accounts.find({}, { password: 0 }).sort({ role: 1, fullName: 1 }).toArray(),
    patientAccounts: db.patients.find({}, { password: 0 }).sort({ patientCode: 1 }).toArray(),
    appointmentsByStatus: db.appointments.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]).toArray(),
  }
);

// 11.28 Lịch trực ca tối (EVENING: 17:30 - 20:30) của bác sĩ & các lịch hẹn khung giờ tối.
showResult('11.28 Danh sách ca trực tối (EVENING) và lịch hẹn từ 17:30 - 20:30',
  {
    eveningSchedules: db.doctor_schedules.find(
      { shift: 'EVENING' },
      { doctorId: 1, doctorName: 1, specialty: 1, roomName: 1, date: 1, shift: 1, status: 1 }
    ).sort({ date: 1, doctorName: 1 }).toArray(),
    eveningAppointments: db.appointments.find(
      { timeSlot: { $gte: '17:30' } },
      { appointmentCode: 1, patientName: 1, doctorName: 1, appointmentDate: 1, timeSlot: 1, status: 1 }
    ).sort({ appointmentDate: -1, timeSlot: 1 }).toArray(),
  }
);

// 11.29 Lịch sử giao dịch nhập/xuất/điều chỉnh kho thuốc gần nhất (GET /api/admin/pharmacy/drugs/{id}/transactions).
showResult('11.29 20 giao dịch kho thuốc gần nhất',
  db.stock_transactions.find({}, { drugId: 1, drugCode: 1, drugName: 1, type: 1, quantity: 1, reason: 1, performedBy: 1, timestamp: 1 })
    .sort({ timestamp: -1 }).limit(20)
);

// ==============================================================================================
// PHÂN HỆ 12: DASHBOARD VẬN HÀNH GIỐNG /api/reports/dashboard, /departments, /export
// ==============================================================================================
printHeader('FEATURE 12', 'THỐNG KÊ DASHBOARD VÀ HIỆU SUẤT THEO CHUYÊN KHOA');

// 12.1 Dashboard: doanh thu hôm nay/lũy kế, lượt khám, tồn kho, nhân sự, lịch hẹn.
showResult('12.1 Dashboard tổng hợp theo đúng các chỉ số ClinicDashboardStatsDto',
  {
    revenue: db.bills.aggregate([
      { $match: { paymentStatus: 'PAID' } },
      { $group: { _id: null,
        revenueToday: { $sum: { $cond: [{ $regexMatch: { input: { $ifNull: ['$paidAt', { $ifNull: ['$updatedAt', ''] }] }, regex: `^${today}` } }, '$totalAmount', 0] } },
        revenueTotal: { $sum: '$totalAmount' } } },
    ]).toArray(),
    visits: db.queue_tickets.aggregate([
      { $match: { checkinTime: { $regex: `^${today}` } } },
      { $group: { _id: null, visitsToday: { $sum: 1 },
        visitsWaiting: { $sum: { $cond: [{ $eq: ['$status', 'WAITING'] }, 1, 0] } },
        visitsCompleted: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
        visitsInProgress: { $sum: { $cond: [{ $in: ['$status', ['WAITING', 'COMPLETED']] }, 0, 1] } } } },
    ]).toArray(),
    inventory: db.pharmacy_drugs.aggregate([
      { $match: { status: { $ne: 'DISCONTINUED' } } },
      { $group: { _id: null, totalDrugs: { $sum: 1 },
        criticalStockCount: { $sum: { $cond: [{ $lte: ['$stockQuantity', 10] }, 1, 0] } },
        lowStockCount: { $sum: { $cond: [{ $lte: ['$stockQuantity', 30] }, 1, 0] } },
        pharmacyInventoryValue: { $sum: { $multiply: [{ $ifNull: ['$salePrice', 0] }, '$stockQuantity'] } } } },
    ]).toArray(),
    activeStaffCount: db.staff_accounts.countDocuments({ status: 'ACTIVE' }),
    activeDoctorsOnDutyCount: db.doctor_schedules.distinct('doctorId', { status: 'CONFIRMED', date: { $gte: scheduleDay, $lt: scheduleNextDay } }).length,
    appointments: db.appointments.aggregate([
      { $group: { _id: null, totalAppointments: { $sum: 1 },
        confirmedAppointments: { $sum: { $cond: [{ $eq: ['$status', 'CONFIRMED'] }, 1, 0] } },
        checkedInAppointments: { $sum: { $cond: [{ $eq: ['$status', 'CHECKED_IN'] }, 1, 0] } },
        cancelledAppointments: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } } } },
    ]).toArray(),
    appointmentCompletionRate: db.appointments.aggregate([
      { $group: { _id: null, total: { $sum: 1 }, checkedIn: { $sum: { $cond: [{ $eq: ['$status', 'CHECKED_IN'] }, 1, 0] } } } },
      { $project: { _id: 0, ratePercent: { $cond: [{ $gt: ['$total', 0] }, { $round: [{ $multiply: [{ $divide: ['$checkedIn', '$total'] }, 100] }, 1] }, 0] } } },
    ]).toArray(),
  }
);

// 12.1b GET /api/billing/summary đúng theo BillingServiceImpl.
// Lưu ý: trường paidTodayTotal trong backend hiện cộng toàn bộ PAID, không lọc theo ngày.
showResult('12.1b Thống kê sổ thu ngân như BillingSummaryDto',
  db.bills.aggregate([
    { $group: { _id: null,
      paidTodayTotal: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, { $ifNull: ['$totalAmount', 0] }, 0] } },
      paidCount: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, 1, 0] } },
      vnpayPaidCount: { $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'PAID'] }, { $eq: ['$paymentMethod', 'VNPAY'] }] }, 1, 0] } },
      pendingCount: { $sum: { $cond: [{ $in: ['$paymentStatus', ['UNPAID', 'PENDING_CONFIRMATION']] }, 1, 0] } },
      totalOutstanding: { $sum: { $cond: [{ $in: ['$paymentStatus', ['UNPAID', 'PENDING_CONFIRMATION']] }, { $ifNull: ['$totalAmount', 0] }, 0] } },
    } },
    { $project: { _id: 0, paidTodayTotal: 1, pendingCount: 1, paidCount: 1, totalOutstanding: 1,
      vnpayPercentage: { $cond: [{ $gt: ['$paidCount', 0] }, { $round: [{ $multiply: [{ $divide: ['$vnpayPaidCount', '$paidCount'] }, 100] }, 1] }, 0] } } },
  ])
);

// 12.2 /api/reports/departments: mọi bill trừ CANCELLED; bill không có EMR dùng roomName;
// revenue chỉ cộng bill PAID và tỷ lệ tính trên tổng doanh thu đã thu.
showResult('12.2 Lượt tiếp nhận, doanh thu và tỷ trọng theo chuyên khoa/phòng',
  db.bills.aggregate([
    { $match: { paymentStatus: { $ne: 'CANCELLED' } } },
    { $lookup: { from: 'medical_records', localField: 'recordId', foreignField: '_id', as: 'record' } },
    { $addFields: { department: { $ifNull: [{ $arrayElemAt: ['$record.department', 0] }, { $ifNull: ['$roomName', 'Chưa phân loại'] }] },
      paidRevenue: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, { $ifNull: ['$totalAmount', 0] }, 0] } } },
    { $group: { _id: '$department', visitCount: { $sum: 1 }, revenue: { $sum: '$paidRevenue' } } },
    { $group: { _id: null, totalRevenue: { $sum: '$revenue' }, rows: { $push: '$$ROOT' } } },
    { $unwind: '$rows' },
    { $project: { _id: 0, department: '$rows._id', visitCount: '$rows.visitCount', revenue: '$rows.revenue',
      percentage: { $cond: [{ $gt: ['$totalRevenue', 0] }, { $round: [{ $multiply: [{ $divide: ['$rows.revenue', '$totalRevenue'] }, 100] }, 1] }, 0] } } },
    { $sort: { revenue: -1 } },
  ])
);

// ==============================================================================================
// PHÂN HỆ 13: TOÀN BỘ NGHIỆP VỤ BỔ SUNG & QUẢN TRỊ ĐẦY ĐỦ (UC01, UC08, UC09, UC11, UC13, UC15, UC17, UC19–UC23)
// ==============================================================================================
printHeader('FEATURE 13', 'NGHIỆP VỤ BỔ SUNG & QUẢN TRỊ ĐẦY ĐỦ (VIETQR, VÃNG LAI, CLS, PHỤ LỤC EMR, CRUD ADMIN)');

// 13.1 (UC01) Cập nhật hồ sơ y tế cá nhân & đổi mật khẩu (PUT /api/profile, PUT /api/profile/change-password)
showResult('13.1 (UC01) Cập nhật hồ sơ y tế & mật khẩu bệnh nhân demo',
  db.patients.updateOne(
    { _id: DEMO.patientId },
    {
      $set: {
        bloodType: 'O+',
        allergies: 'Dị ứng Penicillin',
        emergencyContactName: 'Lê Thị Người Thân',
        emergencyContactPhone: '0988112233',
        password: '$2a$10$demoChangedPasswordHashPlaceholder',
        updatedAt: today,
      },
    }
  )
);

// 13.2 (UC08) Đánh dấu đã đọc 1 thông báo & đánh dấu đã đọc tất cả (PATCH /api/notifications/{id}/read, /read-all)
showResult('13.2 (UC08) Đánh dấu đã đọc thông báo demo',
  db.notifications.updateOne(
    { _id: DEMO.notificationId, isRead: false },
    { $set: { isRead: true, readAt: nowIso() } }
  )
);

// 13.3 (UC09) Tiếp nhận khách vãng lai: tự cấp tài khoản theo SĐT (mật khẩu mặc định 123456) & xếp bác sĩ ít tải nhất
showResult('13.3a (UC09) Tạo hồ sơ khách vãng lai kèm tài khoản đăng nhập mặc định',
  db.patients.insertOne({
    _id: DEMO.walkinPatientId,
    patientCode: 'BN-DEMO-WALKIN',
    username: '0909888777',
    password: '$2a$10$demoDefault123456HashPlaceholder',
    fullName: 'Khách Vãng Lai Demo',
    dateOfBirth: '1992-08-20',
    gender: 'NAM',
    phone: '0909888777',
    identityCardNumber: '079092009999',
    address: 'TP. Hồ Chí Minh',
    allergies: 'Không ghi nhận tiền sử dị ứng',
    role: 'PATIENT',
    status: 'ACTIVE',
    totalVisits: 1,
    createdAt: today,
    updatedAt: today,
  })
);

showResult('13.3b (UC09) Đếm số lịch hẹn trong ngày theo từng bác sĩ Khoa Tim Mạch (phục vụ /nearest-available)',
  db.appointments.aggregate([
    { $match: { appointmentDate: today, status: { $ne: 'CANCELLED' }, department: { $regex: 'Tim Mạch', $options: 'i' } } },
    { $group: { _id: '$doctorId', doctorName: { $first: '$doctorName' }, soLichTrongNgay: { $sum: 1 }, khungGioDaDat: { $push: '$timeSlot' } } },
    { $sort: { soLichTrongNgay: 1 } },
  ])
);

// 13.4 (UC11) Điều phối hàng đợi ưu tiên (đưa ca cấp cứu lên đầu) & đánh dấu bỏ qua (SKIPPED)
showResult('13.4 (UC11) Nâng mức ưu tiên EMERGENCY & đưa lên đầu hàng đợi (sortOrder = 0.5)',
  db.queue_tickets.updateOne(
    { _id: DEMO.ticketId },
    { $set: { priority: 'EMERGENCY', sortOrder: 0.5 } }
  )
);

// 13.5 (UC13) Thanh toán hóa đơn bằng VietQR (POST /api/billing/{id}/vietqr/confirm)
db.bills.insertOne({
  _id: DEMO.vietqrBillId,
  billCode: 'HD-DEMO-VIETQR',
  patientId: DEMO.patientId,
  patientCode: 'BN-DEMO-SCRIPT',
  patientName: 'Nguyễn Minh Demo',
  roomName: 'Phòng Khám Nội 101',
  examFee: NumberDecimal('200000'),
  serviceFee: NumberDecimal('0'),
  medicineFee: NumberDecimal('0'),
  totalAmount: NumberDecimal('200000'),
  paymentStatus: 'UNPAID',
  items: [{ type: 'EXAM', name: 'Khám chuyên khoa', quantity: 1, unitPrice: NumberDecimal('200000'), amount: NumberDecimal('200000') }],
  createdAt: nowIso(),
});
showResult('13.5 (UC13) Xác nhận thu tiền qua VietQR (UNPAID -> PAID)',
  db.bills.updateOne(
    { _id: DEMO.vietqrBillId, paymentStatus: 'UNPAID' },
    { $set: { paymentStatus: 'PAID', paymentMethod: 'VIETQR', paidAt: nowIso() } }
  )
);

// 13.6 (UC15) Bổ sung Phụ lục bệnh án (Addendum) sau khi bệnh án đã khóa isLocked=true
showResult('13.6 (UC15) Thêm phụ lục bệnh án vào hồ sơ EMR đã khóa (POST /api/records/{id}/amendments)',
  db.medical_records.updateOne(
    { _id: DEMO.recordId, isLocked: true },
    {
      $push: {
        amendments: {
          amendedAt: nowIso(),
          amendedBy: 'TS.BS Trần Minh Hoàng',
          reason: 'Bổ sung hướng dẫn theo dõi huyết áp tại nhà',
          content: 'Bệnh nhân đo huyết áp sáng/chiều mỗi ngày và mang sổ theo dõi khi tái khám.',
        },
      },
    }
  )
);

// 13.7 (UC17) Phòng Cận lâm sàng nhập & trả kết quả dịch vụ (POST /api/records/{id}/clinical-orders/{idx}/result)
showResult('13.7 (UC17) Trả kết quả cận lâm sàng dịch vụ đầu tiên trong bệnh án (services.0 -> COMPLETED)',
  db.medical_records.updateOne(
    { _id: DEMO.recordId, 'services.0': { $exists: true } },
    {
      $set: {
        'services.0.status': 'COMPLETED',
        'services.0.result': 'Nhịp xoang đều 78 ck/phút, không thiếu máu cơ tim cấp.',
        'services.0.performedBy': 'BS.CKI Nguyễn Minh Khoa',
        'services.0.completedAt': nowIso(),
      },
    }
  )
);

// 13.8 (UC19) Quản trị tài khoản: tạo nhân viên, khóa/mở khóa tài khoản nhân viên & bệnh nhân
showResult('13.8a (UC19) Tạo tài khoản nhân viên mới (POST /api/admin/users)',
  db.staff_accounts.insertOne({
    _id: DEMO.staffId,
    username: 'demo.reception',
    fullName: 'Nhân Viên Tiếp Đón Demo',
    role: 'RECEPTIONIST',
    department: 'Bộ phận Tiếp đón',
    status: 'ACTIVE',
    permissions: ['MANAGE_QUEUE', 'MANAGE_PATIENTS', 'MANAGE_BILLING'],
    createdAt: today,
  })
);
showResult('13.8b (UC19) Khóa tài khoản nhân viên & khóa tài khoản bệnh nhân (status -> LOCKED)',
  {
    lockStaff: db.staff_accounts.updateOne({ _id: DEMO.staffId }, { $set: { status: 'LOCKED', updatedAt: today } }),
    lockPatient: db.patients.updateOne({ _id: DEMO.walkinPatientId }, { $set: { status: 'LOCKED', updatedAt: today } }),
  }
);

// 13.9 (UC20 & UC21) Quản trị danh mục thuốc: thêm thuốc mới, nhập kho (+50), điều chỉnh kho (-2), ngừng kinh doanh
showResult('13.9a (UC20) Thêm thuốc mới vào danh mục (POST /api/admin/pharmacy/drugs)',
  db.pharmacy_drugs.insertOne({
    _id: DEMO.drugId,
    code: 'DEMO-PARA-500',
    name: 'Paracetamol 500mg Demo',
    activeIngredient: 'Paracetamol',
    unit: 'Viên',
    unitPrice: NumberDecimal('2000'),
    stockQuantity: 100,
    minStockThreshold: 10,
    status: 'ACTIVE',
    manufacturer: 'Dược Hậu Giang',
  })
);
showResult('13.9b (UC21) Nhập kho nguyên tử (+50) & ghi lịch sử nhập kho IMPORT',
  {
    incStock: db.pharmacy_drugs.updateOne({ _id: DEMO.drugId }, { $inc: { stockQuantity: 50 } }),
    logImport: db.stock_transactions.insertOne({
      _id: DEMO.importTxId,
      drugId: DEMO.drugId,
      type: 'IMPORT',
      quantityChange: 50,
      note: 'Nhập lô hàng demo kiểm thử',
      performedBy: 'admin',
      timestamp: nowIso(),
    }),
  }
);

// 13.10 (UC22) Quản trị danh mục dịch vụ kỹ thuật & bảng giá (thêm, sửa giá, bật/tắt active)
showResult('13.10 (UC22) Thêm dịch vụ kỹ thuật & cập nhật đơn giá (POST/PUT /api/admin/services)',
  {
    inserted: db.medical_services.insertOne({
      _id: DEMO.serviceId,
      serviceCode: 'DV-DEMO-01',
      serviceName: 'Siêu âm tuyến giáp Demo',
      category: 'CHẨN ĐOÁN HÌNH ẢNH',
      roomName: 'Phòng Siêu Âm 01',
      price: NumberDecimal('220000'),
      unit: 'Lần',
      active: true,
    }),
    updated: db.medical_services.updateOne(
      { _id: DEMO.serviceId },
      { $set: { price: NumberDecimal('250000'), active: false } }
    ),
  }
);

// 13.11 (UC23) Quản trị phân ca trực bác sĩ & kiểm tra xung đột bác sĩ / phòng khám
const demoScheduleDate = new Date('2099-12-31T00:00:00+07:00');
showResult('13.11 (UC23) Kiểm tra xung đột phòng/bác sĩ & tạo ca trực mới (POST /api/admin/schedules)',
  {
    conflictCount: db.doctor_schedules.countDocuments({
      date: demoScheduleDate,
      shift: 'MORNING',
      $or: [{ doctorId: 'usr-doc-01' }, { roomName: 'Phòng Khám Nội 101' }],
    }),
    inserted: db.doctor_schedules.insertOne({
      _id: DEMO.scheduleId,
      doctorId: 'usr-doc-01',
      doctorName: 'TS.BS Trần Minh Hoàng',
      specialty: 'Khoa Tim Mạch',
      roomName: 'Phòng Khám Nội 101',
      date: demoScheduleDate,
      shift: 'MORNING',
      maxPatients: 16,
      bookedPatients: 0,
      status: 'CONFIRMED',
    }),
  }
);

// 13.12 (Hệ thống) Kiểm tra hàng đợi Outbox đồng bộ Cassandra & bộ đếm sinh mã tuần tự counters
showResult('13.12 Hàng đợi cassandra_outbox & bộ đếm counters',
  {
    outboxPending: db.cassandra_outbox.countDocuments(),
    counters: db.counters.find({}).toArray(),
  }
);

// ----------------------------------------------------------------------------------------------
// DỌN DẸP DỮ LIỆU DEMO CỦA SCRIPT (hoàn trả cả tồn kho đã xuất ở 6.2)
// ----------------------------------------------------------------------------------------------
printHeader('CLEANUP', 'DỌN DẸP DỮ LIỆU DEMO SAU KHI CHẠY THỬ NGHIỆM');
cleanup();
print('[CLEANUP] Đã xóa toàn bộ bản ghi demo và hoàn trả tồn kho thuốc.');
