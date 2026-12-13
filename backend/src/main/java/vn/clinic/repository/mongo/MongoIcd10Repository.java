package vn.clinic.repository.mongo;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.stereotype.Repository;
import vn.clinic.config.StorageMode;
import vn.clinic.model.Icd10Code;
import vn.clinic.repository.Icd10Repository;
import vn.clinic.repository.InMemoryIcd10Repository;

import java.util.ArrayList;
import java.util.List;

/** Danh mục mã bệnh ICD-10 lưu trong MongoDB (collection icd10_codes). */
@Slf4j
@Repository
@StorageMode.NoSql
public class MongoIcd10Repository extends MongoSupport<Icd10Code> implements Icd10Repository {

    public static final String COLLECTION = "icd10_codes";
    private static final Sort BY_CODE = Sort.by(Sort.Direction.ASC, "code");

    public MongoIcd10Repository(MongoTemplate mongo) {
        super(mongo, Icd10Code.class, COLLECTION);
    }

    /** Nếu volume MongoDB cũ chưa có collection icd10_codes thì tự nạp 65 mã chuẩn từ classpath. */
    @PostConstruct
    void seedIfEmpty() {
        try {
            if (count(new Criteria()) == 0) {
                List<Icd10Code> seed = new ArrayList<>();
                InMemoryIcd10Repository.loadFromClasspath(seed);
                for (Icd10Code item : seed) {
                    mongo.save(item, COLLECTION);
                }
                log.info("Đã tự động nạp {} mã bệnh ICD-10 vào MongoDB collection '{}'", seed.size(), COLLECTION);
            }
        } catch (Exception e) {
            log.warn("Bỏ qua tự nạp icd10_codes lúc khởi động: {}", e.getMessage());
        }
    }

    @Override
    public List<Icd10Code> findAll() {
        return all(BY_CODE);
    }

    @Override
    public List<Icd10Code> search(String query) {
        if (!hasText(query)) {
            return findAll();
        }
        Criteria c = new Criteria().orOperator(
                containsIgnoreCase("code", query),
                containsIgnoreCase("nameVi", query),
                containsIgnoreCase("nameEn", query)
        );
        return find(c, BY_CODE);
    }
}
