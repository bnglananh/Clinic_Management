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
  appointmentId: 'apt-script-demo',
  ticketId: 'q-script-demo',
  recordId: 'REC-SCRIPT-DEMO',
  billId: 'bill-script-demo',
  stockTxId: 'TX-SCRIPT-DEMO',
  notificationId: 'NOTIF-SCRIPT-DEMO',
};

const cleanup = () => {
  db.patients.deleteOne({ _id: DEMO.patientId });
  db.appointments.deleteOne({ _id: DEMO.appointmentId });
  db.queue_tickets.deleteOne({ _id: DEMO.ticketId });
  db.medical_records.deleteOne({ _id: DEMO.recordId });
  db.bills.deleteOne({ _id: DEMO.billId });
  db.notifications.deleteOne({ _id: DEMO.notificationId });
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

// 6.1 Thuốc tồn kho nguy cấp: stockQuantity <= minAlertThreshold của chính thuốc đó (như /drugs/critical-stock)
showResult('6.1 Cảnh báo tồn kho nguy cấp (stockQuantity <= minAlertThreshold)',
  db.pharmacy_drugs.find(
    { status: 'ACTIVE', $expr: { $lte: ['$stockQuantity', '$minAlertThreshold'] } },
    { code: 1, name: 1, stockQuantity: 1, minAlertThreshold: 1, unit: 1, expiryDate: 1 }
  ).sort({ stockQuantity: 1 })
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

// 8.1 Dự báo số ngày tồn kho còn đủ dùng (Days of Supply) dựa trên tốc độ xuất kho (EXPORT)
showResult('8.1 Dự báo số ngày tồn kho còn đủ dùng theo tốc độ xuất kho 30 ngày',
  db.pharmacy_drugs.aggregate([
    { $match: { status: 'ACTIVE' } },
    {
      $lookup: {
        from: 'stock_transactions',
        let: { did: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$drugId', '$$did'] },
                  { $eq: ['$type', 'EXPORT'] },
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
        tongXuat30Ngay: { $ifNull: [{ $arrayElemAt: ['$exportStats.tongXuat', 0] }, 0] },
      },
    },
    {
      $addFields: {
        tieuThuTrungBinhNgay: { $round: [{ $divide: ['$tongXuat30Ngay', 30] }, 2] },
        soNgayConLai: {
          $cond: [
            { $gt: ['$tongXuat30Ngay', 0] },
            { $round: [{ $divide: ['$stockQuantity', { $divide: ['$tongXuat30Ngay', 30] }] }, 1] },
            999,
          ],
        },
      },
    },
    {
      $addFields: {
        mucDoRuiRo: {
          $switch: {
            branches: [
              { case: { $lte: ['$stockQuantity', 0] }, then: 'OUT_OF_STOCK' },
              { case: { $lte: ['$soNgayConLai', 7] }, then: 'CRITICAL_UNDER_7_DAYS' },
              { case: { $lte: ['$soNgayConLai', 14] }, then: 'WARNING_UNDER_14_DAYS' },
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
        tongXuat30Ngay: 1,
        tieuThuTrungBinhNgay: 1,
        soNgayConLai: 1,
        mucDoRuiRo: 1,
      },
    },
    { $sort: { soNgayConLai: 1, stockQuantity: 1 } },
  ])
);

// 8.2 Đối soát doanh thu theo phương thức (CASH vs VNPAY), ngân hàng VNPay & kiểm tra bất thường trừ kho
showResult('8.2 Đối soát doanh thu theo phương thức thanh toán & ngân hàng VNPay',
  db.bills.aggregate([
    { $match: { paymentStatus: 'PAID' } },
    {
      $group: {
        _id: {
          paymentMethod: '$paymentMethod',
          vnpayBankCode: { $ifNull: ['$vnpayBankCode', 'N/A'] },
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

// 9.1 Tìm các bệnh án đã khóa có followUpDays > 0 nhưng bệnh nhân chưa đặt lịch hẹn mới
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

// ----------------------------------------------------------------------------------------------
// DỌN DẸP DỮ LIỆU DEMO CỦA SCRIPT (hoàn trả cả tồn kho đã xuất ở 6.2)
// ----------------------------------------------------------------------------------------------
printHeader('CLEANUP', 'DỌN DẸP DỮ LIỆU DEMO SAU KHI CHẠY THỬ NGHIỆM');
cleanup();
print('[CLEANUP] Đã xóa toàn bộ bản ghi demo và hoàn trả tồn kho thuốc.');
