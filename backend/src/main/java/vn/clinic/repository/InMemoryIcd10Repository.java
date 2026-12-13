package vn.clinic.repository;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import vn.clinic.config.StorageMode;
import vn.clinic.model.Icd10Code;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

@Slf4j
@Repository
@StorageMode.Memory
public class InMemoryIcd10Repository implements Icd10Repository {

    private final List<Icd10Code> codes = new ArrayList<>();

    @PostConstruct
    public void init() {
        loadFromClasspath(codes);
    }

    public static void loadFromClasspath(List<Icd10Code> target) {
        try (InputStream is = new ClassPathResource("icd10_codes.json").getInputStream()) {
            ObjectMapper mapper = new ObjectMapper();
            List<Icd10Code> loaded = mapper.readValue(is, new TypeReference<List<Icd10Code>>() {});
            int i = 1;
            for (Icd10Code item : loaded) {
                if (item.getId() == null || item.getId().isBlank()) {
                    item.setId(String.format("ICD-%03d", i++));
                }
                target.add(item);
            }
        } catch (Exception e) {
            log.warn("Không thể nạp icd10_codes.json từ classpath: {}", e.getMessage());
        }
    }

    @Override
    public List<Icd10Code> findAll() {
        return List.copyOf(codes);
    }

    @Override
    public List<Icd10Code> search(String query) {
        if (query == null || query.isBlank()) {
            return findAll();
        }
        String q = query.trim().toLowerCase();
        return codes.stream()
                .filter(c -> (c.getCode() != null && c.getCode().toLowerCase().contains(q))
                        || (c.getNameVi() != null && c.getNameVi().toLowerCase().contains(q))
                        || (c.getNameEn() != null && c.getNameEn().toLowerCase().contains(q)))
                .toList();
    }
}
