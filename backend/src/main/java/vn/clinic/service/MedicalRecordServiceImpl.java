package vn.clinic.service;

import vn.clinic.audit.Audited;

import vn.clinic.dto.VitalSignsPointDto;
import vn.clinic.store.VitalSignsHistoryStore;
import java.time.Instant;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import vn.clinic.dto.BillDto;
import vn.clinic.dto.ClinicalRoomOrderDto;
import vn.clinic.dto.CreateBillRequest;
import vn.clinic.dto.CreateMedicalRecordRequest;
import vn.clinic.dto.MedicalRecordDto;
import vn.clinic.dto.QueueTicketDto;
import vn.clinic.dto.SendNotificationRequest;
import vn.clinic.exception.BusinessRuleException;
import vn.clinic.exception.ResourceNotFoundException;
import vn.clinic.model.BillItemType;
import vn.clinic.model.ClinicalServiceOrder;
import vn.clinic.model.MedicalRecord;
import vn.clinic.model.MedicalService;
import vn.clinic.model.NotificationType;
import vn.clinic.model.PatientProfile;
import vn.clinic.model.PharmacyDrug;
import vn.clinic.model.PrescriptionItem;
import vn.clinic.model.QueueStatus;
import vn.clinic.model.QueueTicket;
import vn.clinic.repository.BillRepository;
import vn.clinic.repository.MedicalRecordRepository;
import vn.clinic.repository.MedicalServiceRepository;
import vn.clinic.repository.PatientProfileRepository;
import vn.clinic.repository.PharmacyDrugRepository;
import vn.clinic.repository.QueueTicketRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
public class MedicalRecordServiceImpl implements MedicalRecordService {

    private final MedicalRecordRepository medicalRecordRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final VitalSignsHistoryStore vitalSignsHistoryStore;
    private final BillingService billingService;
    private final BillRepository billRepository;
    private final MedicalServiceRepository medicalServiceRepository;
    private final PharmacyDrugRepository pharmacyDrugRepository;
    private QueueTicketRepository queueTicketRepository;
    private NotificationService notificationService;
    private QueueEventBroadcaster queueEventBroadcaster;

    @Autowired(required = false)
    public void setQueueTicketRepository(QueueTicketRepository queueTicketRepository) {
        this.queueTicketRepository = queueTicketRepository;
    }

    @Autowired(required = false)
    public void setNotificationService(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @Autowired(required = false)
    public void setQueueEventBroadcaster(QueueEventBroadcaster queueEventBroadcaster) {
        this.queueEventBroadcaster = queueEventBroadcaster;
    }

    /** Phí khám dùng khi bảng giá chưa có dịch vụ nhóm "KHÁM BỆNH" nào đang hoạt động. */
    static final double DEFAULT_CONSULTATION_FEE = 150_000;
    private static final String CONSULTATION_CATEGORY = "KHÁM BỆNH";

    public MedicalRecordServiceImpl(
            MedicalRecordRepository medicalRecordRepository,
            PatientProfileRepository patientProfileRepository,
            VitalSignsHistoryStore vitalSignsHistoryStore,
            BillingService billingService,
            BillRepository billRepository,
            MedicalServiceRepository medicalServiceRepository,
            PharmacyDrugRepository pharmacyDrugRepository) {
        this.medicalRecordRepository = medicalRecordRepository;
        this.patientProfileRepository = patientProfileRepository;
        this.vitalSignsHistoryStore = vitalSignsHistoryStore;
        this.billingService = billingService;
        this.billRepository = billRepository;
        this.medicalServiceRepository = medicalServiceRepository;
        this.pharmacyDrugRepository = pharmacyDrugRepository;
    }

    @Override
    public List<MedicalRecordDto> getPatientRecords(String patientId, String keyword, String department, Integer year) {
        List<MedicalRecord> list = medicalRecordRepository.search(patientId, keyword, department, year);
        return list.stream().map(this::mapToDto).collect(Collectors.toList());
    }

    @Override
    public List<MedicalRecordDto> getLockedRecordsByDoctor(String doctorFullName) {
        if (doctorFullName == null || doctorFullName.isBlank()) return List.of();
        String me = doctorFullName.trim().toLowerCase();
        return medicalRecordRepository.findAll().stream()
                .filter(MedicalRecord::isLocked)
                .filter(r -> r.getDoctorName() != null && !r.getDoctorName().isBlank()
                        && (me.equals(r.getDoctorName().trim().toLowerCase())
                            || me.endsWith(" " + r.getDoctorName().trim().toLowerCase())))
                .sorted(java.util.Comparator.comparing(
                        (MedicalRecord r) -> r.getVisitDate() == null ? "" : r.getVisitDate()).reversed())
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    public MedicalRecordDto getRecordById(String id) {
        MedicalRecord record = medicalRecordRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ bệnh án với mã: " + id));
        return mapToDto(record);
    }

    @Override
    public MedicalRecordDto getRecordByVisitCode(String visitCode) {
        MedicalRecord record = medicalRecordRepository.findByVisitCode(visitCode)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ bệnh án với mã lượt khám: " + visitCode));
        return mapToDto(record);
    }

    @Override
    public MedicalRecordDto getRecordByVisitId(String visitId) {
        MedicalRecord record = medicalRecordRepository.findByVisitId(visitId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ bệnh án của lượt khám ID: " + visitId));
        return mapToDto(record);
    }

    @Audited(entity = "EMR", action = "CREATE", summary = "Tạo bệnh án điện tử")
    @Override
    public MedicalRecordDto createRecord(CreateMedicalRecordRequest request) {
        validateNoDuplicatePrescriptions(request.getPrescriptions());
        String patientCode = "BN-2026-0001";
        String patientName = "Bệnh nhân";
        String patientGender = "NAM";
        String patientDob = "1990-01-01";
        List<String> allergies = Collections.emptyList();

        if (request.getPatientId() != null) {
            Optional<PatientProfile> pOpt = patientProfileRepository.findById(request.getPatientId());
            if (pOpt.isEmpty()) {
                pOpt = patientProfileRepository.findByPatientCode(request.getPatientId());
            }
            if (pOpt.isPresent()) {
                PatientProfile p = pOpt.get();
                patientCode = p.getPatientCode();
                patientName = p.getFullName();
                patientGender = p.getGender();
                patientDob = p.getDateOfBirth();
                if (p.getAllergies() != null && !p.getAllergies().isBlank()) {
                    allergies = List.of(p.getAllergies().split(", "));
                }
            }
        }

        long nextIndex = medicalRecordRepository.findAll().size() + 1;
        String visitCode = String.format("EMR-2026-%04d", nextIndex);
        String today = LocalDate.now().toString();
        String nowIso = LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);

        List<ClinicalServiceOrder> enrichedServices = enrichServiceRooms(request.getServices());

        // Nếu visitId đã có hồ sơ nháp chưa khóa (chuyển đi CLS trước đó), cập nhật tiếp thay vì tạo trùng
        if (request.getVisitId() != null && !request.getVisitId().isBlank()) {
            Optional<MedicalRecord> existingDraft = medicalRecordRepository.findByVisitId(request.getVisitId())
                    .filter(r -> !r.isLocked());
            if (existingDraft.isPresent()) {
                MedicalRecord draft = existingDraft.get();
                draft.setChiefComplaint(request.getChiefComplaint());
                draft.setClinicalSymptoms(request.getClinicalSymptoms());
                if (request.getVitals() != null) draft.setVitals(request.getVitals());
                if (request.getDiagnoses() != null) draft.setDiagnoses(request.getDiagnoses());
                if (enrichedServices != null) draft.setServices(enrichedServices);
                if (request.getPrescriptions() != null) draft.setPrescriptions(request.getPrescriptions());
                draft.setDoctorAdvice(request.getDoctorAdvice());
                draft.setFollowUpDays(request.getFollowUpDays());
                draft.setUpdatedAt(nowIso);
                MedicalRecord updatedDraft = medicalRecordRepository.save(draft);
                return mapToDto(updatedDraft);
            }
        }

        MedicalRecord record = MedicalRecord.builder()
                .id("REC-" + UUID.randomUUID().toString().substring(0, 8))
                .visitCode(visitCode)
                .visitId(request.getVisitId())
                .patientId(request.getPatientId())
                .patientCode(patientCode)
                .patientName(patientName)
                .patientGender(patientGender)
                .patientDob(patientDob)
                .department(request.getDepartment() != null ? request.getDepartment() : "Khoa Khám Bệnh")
                .doctorName(request.getDoctorName() != null ? request.getDoctorName() : "Bác sĩ khám")
                .doctorTitle(request.getDoctorTitle() != null ? request.getDoctorTitle() : "BS")
                .roomName(request.getRoomName() != null ? request.getRoomName() : "Phòng Khám Nội")
                .visitDate(today)
                .chiefComplaint(request.getChiefComplaint())
                .clinicalSymptoms(request.getClinicalSymptoms())
                .allergies(allergies)
                .vitals(request.getVitals())
                .diagnoses(request.getDiagnoses() != null ? request.getDiagnoses() : Collections.emptyList())
                .services(enrichedServices != null ? enrichedServices : Collections.emptyList())
                .prescriptions(request.getPrescriptions() != null ? request.getPrescriptions() : Collections.emptyList())
                .doctorAdvice(request.getDoctorAdvice())
                .followUpDays(request.getFollowUpDays())
                .isLocked(false)
                .version(1)
                .createdAt(nowIso)
                .updatedAt(nowIso)
                .build();

        MedicalRecord saved = medicalRecordRepository.save(record);

        // Bệnh án (document) lưu ở MongoDB; riêng sinh hiệu ghi thêm vào chuỗi thời gian Cassandra
        // để vẽ biểu đồ xu hướng qua nhiều lần khám mà không phải đọc lại toàn bộ bệnh án.
        if (saved.getVitals() != null && saved.getPatientId() != null) {
            try {
                vitalSignsHistoryStore.record(new VitalSignsHistoryStore.VitalSignsPoint(
                        saved.getPatientId(), Instant.now(), saved.getVisitId(), saved.getId(),
                        saved.getDoctorName(), saved.getVitals()));
            } catch (RuntimeException e) {
                log.warn("Không ghi được sinh hiệu vào chuỗi thời gian cho bệnh án {}: {}", saved.getId(), e.getMessage());
            }
        }

        log.info("Created medical record: visitCode={}, patient={}", saved.getVisitCode(), saved.getPatientName());
        return mapToDto(saved);
    }

    @Override
    public List<ClinicalRoomOrderDto> getClinicalOrdersByRoom(String roomName, String status) {
        List<MedicalService> catalog = medicalServiceRepository.findAll();
        List<ClinicalRoomOrderDto> orders = new ArrayList<>();
        String roomFilter = roomName != null ? roomName.trim().toLowerCase() : "";
        String statusFilter = status != null ? status.trim().toUpperCase() : "PENDING";

        for (MedicalRecord r : medicalRecordRepository.findAll()) {
            if (r.getServices() == null || r.getServices().isEmpty()) continue;
            for (int i = 0; i < r.getServices().size(); i++) {
                ClinicalServiceOrder svc = r.getServices().get(i);
                String orderStatus = svc.getStatus() != null ? svc.getStatus().toUpperCase() : "PENDING";
                if (!"ALL".equals(statusFilter) && !statusFilter.equals(orderStatus)) {
                    continue;
                }
                String resolvedRoom = resolveRoomForService(svc, catalog);
                if (!roomFilter.isEmpty() && !resolvedRoom.toLowerCase().contains(roomFilter)) {
                    continue;
                }
                String ticketNumber = (r.getVisitId() != null && r.getVisitId().startsWith("VISIT-"))
                        ? r.getVisitId().substring(6) : r.getVisitId();
                orders.add(ClinicalRoomOrderDto.builder()
                        .recordId(r.getId())
                        .visitId(r.getVisitId())
                        .visitCode(r.getVisitCode())
                        .ticketNumber(ticketNumber)
                        .patientId(r.getPatientId())
                        .patientCode(r.getPatientCode())
                        .patientName(r.getPatientName())
                        .patientGender(r.getPatientGender())
                        .patientDob(r.getPatientDob())
                        .orderingDoctorName(r.getDoctorName())
                        .orderingRoomName(r.getRoomName())
                        .serviceIndex(i)
                        .category(svc.getCategory())
                        .serviceName(svc.getName())
                        .roomName(resolvedRoom)
                        .status(orderStatus)
                        .result(svc.getResult())
                        .performedBy(svc.getPerformedBy())
                        .completedAt(svc.getCompletedAt())
                        .visitDate(r.getVisitDate())
                        .build());
            }
        }
        return orders;
    }

    @Audited(entity = "EMR", action = "CLS_RESULT", id = "recordId", summary = "Trả kết quả cận lâm sàng tại phòng chức năng")
    @Override
    public MedicalRecordDto completeClinicalOrder(String recordId, int serviceIndex, String result, String performedBy) {
        MedicalRecord record = medicalRecordRepository.findById(recordId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ bệnh án: " + recordId));
        if (record.isLocked()) {
            throw new BusinessRuleException("Bệnh án đã khóa, không thể sửa kết quả cận lâm sàng.");
        }
        if (record.getServices() == null || serviceIndex < 0 || serviceIndex >= record.getServices().size()) {
            throw new BusinessRuleException("Không tìm thấy chỉ định dịch vụ cần trả kết quả.");
        }

        ClinicalServiceOrder svc = record.getServices().get(serviceIndex);
        svc.setResult(result != null ? result.trim() : "");
        svc.setStatus("COMPLETED");
        svc.setPerformedBy(performedBy != null && !performedBy.isBlank() ? performedBy.trim() : "BS. Phòng Cận Lâm Sàng");
        svc.setCompletedAt(LocalDateTime.now().format(DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy")));
        record.setUpdatedAt(LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));

        MedicalRecord saved = medicalRecordRepository.save(record);

        boolean allCompleted = saved.getServices().stream()
                .allMatch(s -> "COMPLETED".equalsIgnoreCase(s.getStatus()));
        if (allCompleted && queueTicketRepository != null) {
            queueTicketRepository.findByPatientId(saved.getPatientId()).stream()
                    .filter(t -> t.getStatus() == QueueStatus.WAITING_RESULTS)
                    .forEach(ticket -> {
                        ticket.setStatus(QueueStatus.RESULTS_READY);
                        QueueTicket updatedTicket = queueTicketRepository.save(ticket);
                        if (queueEventBroadcaster != null) {
                            queueEventBroadcaster.broadcast("RESULTS_READY", QueueTicketDto.fromEntity(updatedTicket));
                        }
                        if (notificationService != null && updatedTicket.getDoctorId() != null && !updatedTicket.getDoctorId().isBlank()) {
                            try {
                                notificationService.sendNotification(SendNotificationRequest.builder()
                                        .userId(updatedTicket.getDoctorId())
                                        .title("Bệnh nhân đã có đủ kết quả CLS")
                                        .content(String.format("Bệnh nhân %s (STT %s) đã hoàn tất cận lâm sàng và quay lại hàng đợi %s. Mời bác sĩ gọi vào khám.",
                                                updatedTicket.getPatientName(), updatedTicket.getTicketNumber(),
                                                updatedTicket.getRoomName() != null ? updatedTicket.getRoomName() : "phòng khám"))
                                        .type(NotificationType.QUEUE)
                                        .referenceId(updatedTicket.getId())
                                        .build());
                            } catch (Exception e) {
                                log.warn("Không gửi được thông báo hoàn tất CLS cho bác sĩ: {}", e.getMessage());
                            }
                        }
                    });

            if (notificationService != null && saved.getPatientId() != null) {
                try {
                    notificationService.sendNotification(SendNotificationRequest.builder()
                            .userId(saved.getPatientId())
                            .title("Đã có đủ kết quả cận lâm sàng")
                            .content(String.format("Kết quả xét nghiệm/CĐHA của bạn đã hoàn tất. Vui lòng quay lại %s để bác sĩ kết luận.",
                                    saved.getRoomName() != null ? saved.getRoomName() : "phòng khám"))
                            .type(NotificationType.QUEUE)
                            .referenceId(saved.getId())
                            .build());
                } catch (Exception e) {
                    log.warn("Không gửi được thông báo hoàn tất CLS: {}", e.getMessage());
                }
            }
        }
        return mapToDto(saved);
    }

    private List<ClinicalServiceOrder> enrichServiceRooms(List<ClinicalServiceOrder> services) {
        if (services == null) return null;
        List<MedicalService> catalog = medicalServiceRepository.findAll();
        for (ClinicalServiceOrder s : services) {
            if (s.getRoomName() == null || s.getRoomName().isBlank()) {
                s.setRoomName(resolveRoomForService(s, catalog));
            }
            if (s.getStatus() == null || s.getStatus().isBlank()) {
                s.setStatus("PENDING");
            }
        }
        return services;
    }

    private String resolveRoomForService(ClinicalServiceOrder svc, List<MedicalService> catalog) {
        if (svc.getRoomName() != null && !svc.getRoomName().isBlank()) {
            return svc.getRoomName();
        }
        if (svc.getName() != null) {
            for (MedicalService ms : catalog) {
                if (ms.getServiceName() != null && ms.getServiceName().equalsIgnoreCase(svc.getName())
                        && ms.getRoomName() != null && !ms.getRoomName().isBlank()) {
                    return ms.getRoomName();
                }
            }
            String lower = svc.getName().toLowerCase();
            if (lower.contains("siêu âm") || lower.contains("x-quang") || lower.contains("nội soi")) {
                return "Phòng Chẩn Đoán Hình Ảnh";
            }
            if (lower.contains("điện tâm đồ") || lower.contains("ecg")) {
                return "Phòng Thăm Dò Chức Năng";
            }
        }
        return "Phòng Xét Nghiệm";
    }

    @Override
    public List<VitalSignsPointDto> getVitalSignsHistory(String patientId, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 100));
        return vitalSignsHistoryStore.latest(patientId, safeLimit).stream()
                .map(VitalSignsPointDto::from)
                .collect(Collectors.toList());
    }

    @Audited(entity = "EMR", action = "LOCK", id = "id", summary = "Khóa bệnh án (không cho sửa)")
    @Override
    public MedicalRecordDto lockRecord(String id) {
        String nowStr = LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        Optional<MedicalRecord> lockedOpt = medicalRecordRepository.atomicLock(id, nowStr);
        MedicalRecord saved;
        if (lockedOpt.isPresent()) {
            saved = lockedOpt.get();
            log.info("Locked medical record atomically: id={}, visitCode={}", saved.getId(), saved.getVisitCode());
        } else {
            saved = medicalRecordRepository.findById(id)
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ bệnh án ID: " + id));
        }

        // Khám xong -> chuyển sang thu ngân: lập hóa đơn từ phí khám, dịch vụ đã chỉ định và đơn thuốc.
        // Gọi lại /lock (vd. lần trước lỗi khi lập hóa đơn) chỉ lập hóa đơn nếu bệnh án chưa có.
        createBillForRecordIfMissing(saved);
        completeVisitTicket(saved);
        return mapToDto(saved);
    }

    /**
     * Khóa bệnh án = kết thúc lượt khám: phiếu hàng đợi của lượt khám chuyển COMPLETED ngay ở server.
     * Trước đây chỉ giao diện gọi thêm PATCH /queue/{id}/status; gọi API trực tiếp hoặc lỗi mạng ở bước đó
     * để lại phiếu "Đang khám" mãi, chặn bác sĩ mở đúng bệnh nhân kế tiếp.
     */
    private void completeVisitTicket(MedicalRecord record) {
        if (queueTicketRepository == null || record.getVisitId() == null) return;
        queueTicketRepository.findById(record.getVisitId()).ifPresent(ticket -> {
            if (ticket.getStatus() == QueueStatus.COMPLETED || ticket.getStatus() == QueueStatus.SKIPPED) return;
            ticket.setStatus(QueueStatus.COMPLETED);
            QueueTicket updated = queueTicketRepository.save(ticket);
            if (queueEventBroadcaster != null) {
                queueEventBroadcaster.broadcast("STATUS", QueueTicketDto.fromEntity(updated));
            }
        });
    }

    private void createBillForRecordIfMissing(MedicalRecord record) {
        boolean exists = record.getVisitId() != null && billRepository.findByVisitId(record.getVisitId()).stream()
                .anyMatch(b -> record.getId().equals(b.getRecordId()));
        if (exists) {
            return;
        }

        List<CreateBillRequest.CreateBillItemRequest> items = new ArrayList<>();
        MedicalService consultation = findConsultationService(record.getRoomName(), record.getDepartment());
        items.add(CreateBillRequest.CreateBillItemRequest.builder()
                .type(BillItemType.CONSULTATION)
                .name(consultation != null ? consultation.getServiceName() : "Phí khám bệnh")
                .unit("Lượt")
                .quantity(1)
                .unitPrice(consultation != null && consultation.getPrice() != null
                        ? consultation.getPrice() : java.math.BigDecimal.valueOf(DEFAULT_CONSULTATION_FEE))
                .build());

        if (record.getServices() != null) {
            for (ClinicalServiceOrder service : record.getServices()) {
                items.add(CreateBillRequest.CreateBillItemRequest.builder()
                        .type(BillItemType.SERVICE)
                        .name(service.getName())
                        .unit("Lần")
                        .quantity(1)
                        .unitPrice(service.getPrice() != null ? java.math.BigDecimal.valueOf(service.getPrice()) : java.math.BigDecimal.ZERO)
                        .build());
            }
        }

        List<String> notInStock = new ArrayList<>();
        if (record.getPrescriptions() != null) {
            for (PrescriptionItem rx : record.getPrescriptions()) {
                if (rx.getQuantity() <= 0) continue;
                Optional<PharmacyDrug> drug = resolveDrug(rx);
                if (drug.isEmpty()) {
                    // Thuốc ngoài kho: bệnh nhân tự mua theo đơn, không thu tiền tại quầy
                    notInStock.add(rx.getName());
                    continue;
                }
                PharmacyDrug d = drug.get();
                items.add(CreateBillRequest.CreateBillItemRequest.builder()
                        .type(BillItemType.MEDICINE)
                        .name(d.getName())
                        .unit(d.getUnit())
                        .quantity(rx.getQuantity())
                        .unitPrice(d.getSalePrice() != null ? d.getSalePrice() : java.math.BigDecimal.ZERO)
                        .drugId(d.getId())
                        .build());
            }
        }

        String notes = "Lập tự động khi khóa bệnh án " + record.getVisitCode();
        if (!notInStock.isEmpty()) {
            notes += " | Thuốc không có trong kho (bệnh nhân tự mua): " + String.join(", ", notInStock);
        }

        String visitId = record.getVisitId();
        String ticketNumber = visitId != null && visitId.startsWith("VISIT-") ? visitId.substring(6) : null;
        BillDto bill = billingService.createBill(CreateBillRequest.builder()
                .visitId(visitId)
                .recordId(record.getId())
                .ticketNumber(ticketNumber)
                .patientId(record.getPatientId())
                .roomName(record.getRoomName())
                .doctorName(record.getDoctorName())
                .items(items)
                .notes(notes)
                .build());
        log.info("Lập hóa đơn {} cho bệnh án {} (tổng {} đ)", bill.getBillCode(), record.getVisitCode(), bill.getTotalAmount());
    }

    /**
     * Phí khám theo phòng khám của bệnh án; phòng chưa có dịch vụ khám riêng (vd phòng mới mở thêm ca chiều/tối)
     * thì lấy dịch vụ khám của chuyên khoa (cùng giá niêm yết lúc đặt lịch); cuối cùng mới lấy dịch vụ khám rẻ nhất.
     */
    private MedicalService findConsultationService(String roomName, String department) {
        List<MedicalService> consultations = medicalServiceRepository.findAll().stream()
                .filter(s -> s.isActive() && CONSULTATION_CATEGORY.equalsIgnoreCase(s.getCategory()))
                .collect(Collectors.toList());
        Optional<MedicalService> byRoom = consultations.stream()
                .filter(s -> roomName != null && roomName.equalsIgnoreCase(s.getRoomName()))
                .findFirst();
        if (byRoom.isPresent()) return byRoom.get();
        String key = departmentKey(department);
        if (key != null) {
            Optional<MedicalService> byDept = consultations.stream()
                    .filter(s -> s.getServiceName() != null && s.getServiceName().toLowerCase().contains(key))
                    .max(Comparator.comparing(MedicalService::getPrice, Comparator.nullsFirst(Comparator.naturalOrder())));
            if (byDept.isPresent()) return byDept.get();
        }
        return consultations.stream()
                .filter(s -> s.getPrice() != null)
                .min(Comparator.comparing(MedicalService::getPrice))
                .orElse(null);
    }

    /** Từ khóa nhận diện chuyên khoa trong tên dịch vụ khám (khớp cách tính giá ở màn hình đặt lịch). */
    private static String departmentKey(String department) {
        if (department == null || department.isBlank()) return null;
        String d = department.toLowerCase();
        if (d.contains("tim")) return "tim";
        if (d.contains("tiêu")) return "tiêu";
        if (d.contains("tai")) return "tai";
        if (d.contains("nội")) return "nội tổng quát"; // tránh khớp nhầm "Tai Mũi Họng kèm nội soi"
        return null;
    }

    /** Tìm thuốc trong kho theo ID, rồi mã thuốc, rồi đúng tên. */
    private void validateNoDuplicatePrescriptions(List<PrescriptionItem> prescriptions) {
        if (prescriptions == null || prescriptions.size() < 2) return;
        java.util.Set<String> seenIds = new java.util.HashSet<>();
        java.util.Set<String> seenCodes = new java.util.HashSet<>();
        java.util.Set<String> seenNames = new java.util.HashSet<>();
        for (PrescriptionItem rx : prescriptions) {
            if (rx == null) continue;
            String label = rx.getName() != null && !rx.getName().isBlank() ? rx.getName() : rx.getCode();
            if (rx.getDrugId() != null && !rx.getDrugId().isBlank()
                    && !seenIds.add(rx.getDrugId().trim().toLowerCase())) {
                throw new BusinessRuleException("Không được kê trùng thuốc trong cùng một đơn thuốc: " + label);
            }
            if (rx.getCode() != null && !rx.getCode().isBlank()
                    && !seenCodes.add(rx.getCode().trim().toLowerCase())) {
                throw new BusinessRuleException("Không được kê trùng thuốc trong cùng một đơn thuốc: " + label);
            }
            if (rx.getName() != null && !rx.getName().isBlank()
                    && !seenNames.add(rx.getName().trim().toLowerCase())) {
                throw new BusinessRuleException("Không được kê trùng thuốc trong cùng một đơn thuốc: " + label);
            }
        }
    }

    private Optional<PharmacyDrug> resolveDrug(PrescriptionItem rx) {
        if (rx.getDrugId() != null && !rx.getDrugId().isBlank()) {
            Optional<PharmacyDrug> byId = pharmacyDrugRepository.findById(rx.getDrugId());
            if (byId.isPresent()) return byId;
        }
        if (rx.getCode() != null && !rx.getCode().isBlank()) {
            Optional<PharmacyDrug> byCode = pharmacyDrugRepository.findByCode(rx.getCode());
            if (byCode.isPresent()) return byCode;
        }
        if (rx.getName() != null) {
            return pharmacyDrugRepository.findAll().stream()
                    .filter(d -> d.getName() != null && d.getName().equalsIgnoreCase(rx.getName().trim()))
                    .findFirst();
        }
        return Optional.empty();
    }

    private MedicalRecordDto mapToDto(MedicalRecord r) {
        return MedicalRecordDto.builder()
                .id(r.getId())
                .visitCode(r.getVisitCode())
                .visitId(r.getVisitId())
                .patientId(r.getPatientId())
                .patientCode(r.getPatientCode())
                .patientName(r.getPatientName())
                .patientGender(r.getPatientGender())
                .patientDob(r.getPatientDob())
                .department(r.getDepartment())
                .doctorName(r.getDoctorName())
                .doctorTitle(r.getDoctorTitle())
                .roomName(r.getRoomName())
                .visitDate(r.getVisitDate())
                .chiefComplaint(r.getChiefComplaint())
                .clinicalSymptoms(r.getClinicalSymptoms())
                .allergies(r.getAllergies())
                .vitals(r.getVitals())
                .diagnoses(r.getDiagnoses())
                .services(r.getServices())
                .prescriptions(r.getPrescriptions())
                .doctorAdvice(r.getDoctorAdvice())
                .followUpDays(r.getFollowUpDays())
                .isLocked(r.isLocked())
                .version(r.getVersion())
                .createdAt(r.getCreatedAt())
                .build();
    }
}
