package vn.clinic.repository;

import vn.clinic.model.DrugStatus;
import vn.clinic.model.PharmacyDrug;

import java.util.List;
import java.util.Optional;

public interface PharmacyDrugRepository {
    List<PharmacyDrug> findAll();
    Optional<PharmacyDrug> findById(String id);
    Optional<PharmacyDrug> findByCode(String code);
    PharmacyDrug save(PharmacyDrug drug);
    boolean existsByCode(String code);
    boolean existsByCodeAndIdNot(String code, String id);
    List<PharmacyDrug> search(String query, DrugStatus status);
    List<PharmacyDrug> findLowStock(int threshold);
    List<PharmacyDrug> findCriticalStock();

    /** Trừ kho nguyên tử tại tầng CSDL: chỉ trừ nếu còn đủ tồn kho và chưa ngừng kinh doanh. */
    default Optional<PharmacyDrug> atomicDeductStock(String drugId, int quantity) {
        synchronized (this) {
            return findById(drugId)
                    .filter(d -> d.getStatus() != DrugStatus.DISCONTINUED && d.getStockQuantity() >= quantity)
                    .map(d -> {
                        d.setStockQuantity(d.getStockQuantity() - quantity);
                        return save(d);
                    });
        }
    }

    /** Hoàn trả tồn kho nguyên tử (dùng để bù trừ rollback nếu 1 thuốc trong đơn không đủ tồn). */
    default Optional<PharmacyDrug> atomicRestoreStock(String drugId, int quantity) {
        synchronized (this) {
            return findById(drugId).map(d -> {
                d.setStockQuantity(d.getStockQuantity() + quantity);
                return save(d);
            });
        }
    }
}
