package vn.clinic.store.cassandra;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import vn.clinic.config.StorageMode;
import vn.clinic.model.VitalSigns;
import vn.clinic.store.AuditLogStore;
import vn.clinic.store.VitalSignsHistoryStore;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Outbox dự phòng trên MongoDB cho các bản ghi sinh hiệu và nhật ký kiểm toán khi Cassandra lỗi tạm thời.
 * Định kỳ tự động đồng bộ lại sang Cassandra khi kết nối hồi phục để tránh mất dữ liệu phụ.
 */
@Slf4j
@Component
@StorageMode.NoSql
public class CassandraOutboxService {

    public static final String COLLECTION = "cassandra_outbox";

    private final MongoTemplate mongo;
    private CassandraStores.CassandraVitalSignsHistoryStore vitalStore;
    private CassandraStores.CassandraAuditLogStore auditStore;

    public CassandraOutboxService(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    void registerStores(CassandraStores.CassandraVitalSignsHistoryStore vitalStore,
                        CassandraStores.CassandraAuditLogStore auditStore) {
        this.vitalStore = vitalStore;
        this.auditStore = auditStore;
    }

    public void enqueueVital(VitalSignsHistoryStore.VitalSignsPoint p) {
        try {
            OutboxRecord rec = OutboxRecord.builder()
                    .id("obx-v-" + UUID.randomUUID().toString().substring(0, 8))
                    .type("VITAL")
                    .createdAt(Instant.now())
                    .patientId(p.patientId())
                    .recordedAt(p.recordedAt())
                    .visitId(p.visitId())
                    .recordId(p.recordId())
                    .doctorName(p.doctorName())
                    .vitals(p.vitals())
                    .build();
            mongo.save(rec, COLLECTION);
            log.warn("Cassandra tạm gián đoạn -> đã lưu dự phòng sinh hiệu vào MongoDB outbox (id={})", rec.getId());
        } catch (Exception ex) {
            log.error("Không thể lưu sinh hiệu vào Cassandra outbox: {}", ex.getMessage());
        }
    }

    public void enqueueAudit(AuditLogStore.AuditEvent e) {
        try {
            OutboxRecord rec = OutboxRecord.builder()
                    .id("obx-a-" + UUID.randomUUID().toString().substring(0, 8))
                    .type("AUDIT")
                    .createdAt(Instant.now())
                    .entityType(e.entityType())
                    .entityId(e.entityId())
                    .actionType(e.actionType())
                    .actorId(e.actorId())
                    .actorRole(e.actorRole())
                    .actionTime(e.actionTime())
                    .summary(e.summary())
                    .clientIp(e.clientIp())
                    .build();
            mongo.save(rec, COLLECTION);
            log.warn("Cassandra tạm gián đoạn -> đã lưu dự phòng audit log vào MongoDB outbox (id={})", rec.getId());
        } catch (Exception ex) {
            log.error("Không thể lưu audit log vào Cassandra outbox: {}", ex.getMessage());
        }
    }

    @Scheduled(fixedDelay = 15000)
    public void flushPending() {
        if (vitalStore == null || auditStore == null) {
            return;
        }
        List<OutboxRecord> pending;
        try {
            pending = mongo.find(Query.query(new Criteria()).limit(50), OutboxRecord.class, COLLECTION);
        } catch (Exception e) {
            return;
        }
        if (pending.isEmpty()) {
            return;
        }
        int flushed = 0;
        for (OutboxRecord rec : pending) {
            try {
                if ("VITAL".equals(rec.getType())) {
                    vitalStore.writeDirect(new VitalSignsHistoryStore.VitalSignsPoint(
                            rec.getPatientId(), rec.getRecordedAt(), rec.getVisitId(),
                            rec.getRecordId(), rec.getDoctorName(), rec.getVitals()));
                } else if ("AUDIT".equals(rec.getType())) {
                    auditStore.writeDirect(new AuditLogStore.AuditEvent(
                            rec.getEntityType(), rec.getEntityId(), rec.getActionType(),
                            rec.getActorId(), rec.getActorRole(), rec.getActionTime(),
                            rec.getSummary(), rec.getClientIp()));
                }
                mongo.remove(Query.query(Criteria.where("_id").is(rec.getId())), COLLECTION);
                flushed++;
            } catch (Exception ex) {
                log.debug("Cassandra vẫn chưa sẵn sàng để flush outbox {}: {}", rec.getId(), ex.getMessage());
                break;
            }
        }
        if (flushed > 0) {
            log.info("Đã đồng bộ lại {} bản ghi từ MongoDB outbox sang Apache Cassandra.", flushed);
        }
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @Document(collection = COLLECTION)
    public static class OutboxRecord {
        @Id
        private String id;
        private String type; // VITAL | AUDIT
        private Instant createdAt;

        // VITAL fields
        private String patientId;
        private Instant recordedAt;
        private String visitId;
        private String recordId;
        private String doctorName;
        private VitalSigns vitals;

        // AUDIT fields
        private String entityType;
        private String entityId;
        private String actionType;
        private String actorId;
        private String actorRole;
        private Instant actionTime;
        private String summary;
        private String clientIp;
    }
}
