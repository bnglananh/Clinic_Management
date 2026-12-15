package vn.clinic.service;

import vn.clinic.audit.Audited;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import vn.clinic.store.DrugKnowledgeGraph;
import vn.clinic.dto.*;
import vn.clinic.exception.BusinessRuleException;
import vn.clinic.exception.DuplicateResourceException;
import vn.clinic.exception.ResourceNotFoundException;
import vn.clinic.model.DrugStatus;
import vn.clinic.model.PharmacyDrug;
import vn.clinic.model.StockTransaction;
import vn.clinic.model.StockTransactionType;
import vn.clinic.repository.PharmacyDrugRepository;
import vn.clinic.repository.StockTransactionRepository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
public class PharmacyServiceImpl implements PharmacyService {

    private final PharmacyDrugRepository pharmacyDrugRepository;
    private final StockTransactionRepository stockTransactionRepository;
    private DrugKnowledgeGraph drugKnowledgeGraph;

    public PharmacyServiceImpl(
            PharmacyDrugRepository pharmacyDrugRepository,
            StockTransactionRepository stockTransactionRepository) {
        this.pharmacyDrugRepository = pharmacyDrugRepository;
        this.stockTransactionRepository = stockTransactionRepository;
    }

    @Autowired(required = false)
    public void setDrugKnowledgeGraph(DrugKnowledgeGraph drugKnowledgeGraph) {
        this.drugKnowledgeGraph = drugKnowledgeGraph;
    }

    private void syncDrugToKnowledgeGraph(PharmacyDrug drug) {
        if (drugKnowledgeGraph == null || drug == null)
            return;
        try {
            drugKnowledgeGraph.upsertDrug(drug.getCode(), drug.getName(), drug.getActiveIngredient());
        } catch (Exception e) {
            log.warn("Không thể đồng bộ thuốc {} sang Neo4j: {}", drug.getCode(), e.getMessage());
        }
    }

    // =========================================================================
    // Quản lý danh mục thuốc
    // =========================================================================

    @Override
    public List<PharmacyDrugDto> getAllDrugs(String query, DrugStatus status) {
        return pharmacyDrugRepository.search(query, status).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    public PharmacyDrugDto getDrugById(String id) {
        PharmacyDrug drug = findDrugOrThrow(id);
        return mapToDto(drug);
    }

    @Override
    public PharmacyDrugDto getDrugByCode(String code) {
        PharmacyDrug drug = pharmacyDrugRepository.findByCode(code)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thuốc với mã: " + code));
        return mapToDto(drug);
    }

    @Audited(entity = "PHARMACY", action = "CREATE", summary = "Thêm thuốc vào danh mục")
    @Override
    public PharmacyDrugDto createDrug(CreateDrugRequest request) {
        // Kiểm tra trùng mã thuốc
        if (pharmacyDrugRepository.existsByCode(request.getCode())) {
            throw new DuplicateResourceException("Mã thuốc đã tồn tại trong danh mục hệ thống: " + request.getCode());
        }

        // Kiểm tra giá bán >= giá nhập và hạn sử dụng (nếu có) không ở quá khứ
        validatePrices(request.getImportPrice(), request.getSalePrice());
        validateExpiryDate(request.getExpiryDate(), false);

        PharmacyDrug drug = PharmacyDrug.builder()
                .code(request.getCode().trim().toUpperCase())
                .name(request.getName().trim())
                .activeIngredient(request.getActiveIngredient().trim())
                .strength(request.getStrength().trim())
                .unit(request.getUnit().trim())
                .importPrice(request.getImportPrice())
                .salePrice(request.getSalePrice())
                .stockQuantity(request.getStockQuantity())
                .minAlertThreshold(request.getMinAlertThreshold() > 0 ? request.getMinAlertThreshold() : 10)
                .batchNumber(request.getBatchNumber())
                .expiryDate(request.getExpiryDate())
                .manufacturer(request.getManufacturer())
                .status(request.getStatus() != null ? request.getStatus() : DrugStatus.ACTIVE)
                .build();

        PharmacyDrug saved = pharmacyDrugRepository.save(drug);
        log.info("Created new pharmacy drug: id={}, code={}, name={}", saved.getId(), saved.getCode(), saved.getName());
        syncDrugToKnowledgeGraph(saved);

        // Nếu có số lượng tồn khởi tạo ban đầu, ghi nhận transaction
        if (saved.getStockQuantity() > 0) {
            stockTransactionRepository.save(StockTransaction.builder()
                    .drugId(saved.getId())
                    .drugName(saved.getName())
                    .type(StockTransactionType.IMPORT)
                    .quantityChange(saved.getStockQuantity())
                    .balanceAfter(saved.getStockQuantity())
                    .reason("Khởi tạo danh mục thuốc kèm tồn ban đầu")
                    .batchNumber(saved.getBatchNumber())
                    .performedBy("admin")
                    .timestamp(LocalDateTime.now())
                    .build());
        }

        return mapToDto(saved);
    }

    @Override
    public PharmacyDrugDto updateDrug(String id, UpdateDrugRequest request) {
        PharmacyDrug drug = findDrugOrThrow(id);

        validatePrices(request.getImportPrice(), request.getSalePrice());

        drug.setName(request.getName().trim());
        drug.setActiveIngredient(request.getActiveIngredient().trim());
        drug.setStrength(request.getStrength().trim());
        drug.setUnit(request.getUnit().trim());
        drug.setImportPrice(request.getImportPrice());
        drug.setSalePrice(request.getSalePrice());
        if (request.getMinAlertThreshold() > 0) {
            drug.setMinAlertThreshold(request.getMinAlertThreshold());
        }
        if (request.getBatchNumber() != null)
            drug.setBatchNumber(request.getBatchNumber());
        if (request.getExpiryDate() != null) {
            validateExpiryDate(request.getExpiryDate(), false);
            drug.setExpiryDate(request.getExpiryDate().trim());
        }
        if (request.getManufacturer() != null)
            drug.setManufacturer(request.getManufacturer());
        if (request.getStatus() != null)
            drug.setStatus(request.getStatus());

        PharmacyDrug updated = pharmacyDrugRepository.save(drug);
        log.info("Updated pharmacy drug: id={}, name={}", updated.getId(), updated.getName());
        syncDrugToKnowledgeGraph(updated);
        return mapToDto(updated);
    }

    @Audited(entity = "PHARMACY", action = "UPDATE_PRICE", id = "id", summary = "Cập nhật giá thuốc")
    @Override
    public PharmacyDrugDto updatePrice(String id, BigDecimal importPrice, BigDecimal salePrice) {
        PharmacyDrug drug = findDrugOrThrow(id);
        validatePrices(importPrice, salePrice);

        drug.setImportPrice(importPrice);
        drug.setSalePrice(salePrice);
        PharmacyDrug updated = pharmacyDrugRepository.save(drug);
        log.info("Updated drug prices: id={}, import={}, sale={}", id, importPrice, salePrice);
        return mapToDto(updated);
    }

    @Audited(entity = "PHARMACY", action = "TOGGLE_STATUS", id = "id", summary = "Ngừng/mở lại kinh doanh thuốc")
    @Override
    public PharmacyDrugDto toggleDrugStatus(String id) {
        PharmacyDrug drug = findDrugOrThrow(id);

        // Không xóa vật lý, chuyển trạng thái ACTIVE <-> DISCONTINUED
        DrugStatus newStatus = (drug.getStatus() == DrugStatus.ACTIVE) ? DrugStatus.DISCONTINUED : DrugStatus.ACTIVE;
        drug.setStatus(newStatus);

        PharmacyDrug updated = pharmacyDrugRepository.save(drug);
        log.info("Toggled drug status: id={}, newStatus={}", id, newStatus);
        return mapToDto(updated);
    }

    // =========================================================================
    // Quản lý tồn kho thuốc
    // =========================================================================

    @Audited(entity = "PHARMACY", action = "ADJUST_STOCK", id = "id", summary = "Điều chỉnh tồn kho")
    @Override
    public PharmacyDrugDto adjustStock(String id, StockAdjustmentRequest request) {
        PharmacyDrug drug = findDrugOrThrow(id);
        int currentStock = drug.getStockQuantity();
        int change = 0;
        int newBalance = 0;

        switch (request.getType()) {
            case IMPORT:
                change = request.getQuantity();
                newBalance = currentStock + change;
                if (request.getBatchNumber() != null && !request.getBatchNumber().isBlank()) {
                    drug.setBatchNumber(request.getBatchNumber().trim());
                }
                if (request.getExpiryDate() != null && !request.getExpiryDate().isBlank()) {
                    validateExpiryDate(request.getExpiryDate(), false);
                    drug.setExpiryDate(request.getExpiryDate().trim());
                }
                break;

            case EXPORT:
                // Số lượng xuất kho không được lớn hơn số lượng tồn
                if (request.getQuantity() > currentStock) {
                    throw new BusinessRuleException(
                            String.format("Số lượng xuất kho (%d) vượt quá số lượng tồn hiện tại (%d) của thuốc %s",
                                    request.getQuantity(), currentStock, drug.getName()));
                }
                change = -request.getQuantity();
                newBalance = currentStock + change;
                break;

            case ADJUSTMENT:
                // Điều chỉnh trực tiếp thành số lượng mới
                change = request.getQuantity() - currentStock;
                newBalance = request.getQuantity();
                break;

            case PRESCRIPTION_DISPENSE:
                if (request.getQuantity() > currentStock) {
                    throw new BusinessRuleException(
                            String.format("Không đủ tồn kho để cấp phát đơn thuốc. Tồn hiện tại: %d, yêu cầu: %d",
                                    currentStock, request.getQuantity()));
                }
                change = -request.getQuantity();
                newBalance = currentStock + change;
                break;
        }

        drug.setStockQuantity(newBalance);
        PharmacyDrug updated = pharmacyDrugRepository.save(drug);

        // Ghi nhận nhật ký biến động kho bắt buộc
        StockTransaction tx = StockTransaction.builder()
                .drugId(drug.getId())
                .drugName(drug.getName())
                .type(request.getType())
                .quantityChange(change)
                .balanceAfter(newBalance)
                .reason(request.getReason())
                .batchNumber(drug.getBatchNumber())
                .performedBy(request.getPerformedBy() != null ? request.getPerformedBy() : "admin")
                .timestamp(LocalDateTime.now())
                .build();
        stockTransactionRepository.save(tx);

        // Cảnh báo tồn kho nguy cấp khi tồn <= 10
        if (newBalance <= 10) {
            log.warn("CẢNH BÁO TỒN KHO NGUY CẤP: Thuốc {} (id={}) hiện chỉ còn {} đơn vị (ngưỡng <= 10)",
                    drug.getName(), drug.getId(), newBalance);
        }

        return mapToDto(updated);
    }

    @Audited(entity = "PHARMACY", action = "DEDUCT_STOCK", id = "request.invoiceId", summary = "Trừ kho theo đơn thuốc")
    @Override
    public void batchDeductStock(BatchDeductStockRequest request) {
        // Trừ kho nguyên tử từng thuốc ở tầng CSDL (MongoDB findAndModify:
        // stockQuantity >= qty)
        // kèm cơ chế bù trừ (compensating rollback) nếu 1 thuốc trong đơn không đủ tồn
        // hoặc bị trừ đồng thời.
        List<StockDeductionItem> deductedItems = new java.util.ArrayList<>();
        List<PharmacyDrug> updatedDrugs = new java.util.ArrayList<>();

        for (StockDeductionItem item : request.getItems()) {
            PharmacyDrug existing = findDrugOrThrow(item.getDrugId());
            java.util.Optional<PharmacyDrug> deductedOpt = pharmacyDrugRepository.atomicDeductStock(item.getDrugId(),
                    item.getQuantity());
            if (deductedOpt.isEmpty()) {
                // Bù trừ hoàn kho toàn bộ các thuốc đã trừ trước đó trong cùng lô
                for (StockDeductionItem prev : deductedItems) {
                    pharmacyDrugRepository.atomicRestoreStock(prev.getDrugId(), prev.getQuantity());
                }
                throw new BusinessRuleException(
                        String.format("Không đủ thuốc '%s' trong kho để trừ đơn viện phí. Tồn kho: %d, yêu cầu trừ: %d",
                                existing.getName(), existing.getStockQuantity(), item.getQuantity()));
            }
            deductedItems.add(item);
            updatedDrugs.add(deductedOpt.get());
        }

        // Ghi nhật ký biến động kho sau khi toàn bộ lô đã trừ thành công
        for (int i = 0; i < deductedItems.size(); i++) {
            StockDeductionItem item = deductedItems.get(i);
            PharmacyDrug drug = updatedDrugs.get(i);
            stockTransactionRepository.save(StockTransaction.builder()
                    .drugId(drug.getId())
                    .drugName(drug.getName())
                    .type(StockTransactionType.PRESCRIPTION_DISPENSE)
                    .quantityChange(-item.getQuantity())
                    .balanceAfter(drug.getStockQuantity())
                    .reason("Tự động trừ kho thuốc sau khi thanh toán hóa đơn: "
                            + (request.getInvoiceId() != null ? request.getInvoiceId() : "N/A"))
                    .batchNumber(drug.getBatchNumber())
                    .performedBy(request.getPerformedBy() != null ? request.getPerformedBy() : "cashier")
                    .timestamp(LocalDateTime.now())
                    .build());
        }
        log.info("Batch deducted stock atomically for {} items for invoice={}", request.getItems().size(),
                request.getInvoiceId());
    }

    @Override
    public List<PharmacyDrugDto> getLowStockDrugs(Integer threshold) {
        int limit = (threshold != null && threshold > 0) ? threshold : 30;
        return pharmacyDrugRepository.findLowStock(limit).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    public List<PharmacyDrugDto> getCriticalStockDrugs() {
        return pharmacyDrugRepository.findCriticalStock().stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    public List<StockForecastDto> getStockForecast(int windowDays) {
        int days = Math.max(1, Math.min(windowDays, 365));
        LocalDateTime cutoff = LocalDateTime.now().minusDays(days);

        // Tính tổng lượng xuất kho (EXPORT / PRESCRIPTION_DISPENSE) theo drugId trong
        // cửa sổ ngày
        java.util.Map<String, Integer> exportedByDrug = new java.util.HashMap<>();
        for (PharmacyDrug drug : pharmacyDrugRepository.findAll()) {
            if (drug.getStatus() == DrugStatus.DISCONTINUED)
                continue;
            int totalOut = 0;
            for (StockTransaction tx : stockTransactionRepository.findByDrugId(drug.getId())) {
                if (tx.getType() != StockTransactionType.EXPORT
                        && tx.getType() != StockTransactionType.PRESCRIPTION_DISPENSE) {
                    continue;
                }
                if (tx.getTimestamp() != null && tx.getTimestamp().isBefore(cutoff)) {
                    continue;
                }
                totalOut += Math.abs(tx.getQuantityChange());
            }
            exportedByDrug.put(drug.getId(), totalOut);
        }

        return pharmacyDrugRepository.findAll().stream()
                .filter(d -> d.getStatus() != DrugStatus.DISCONTINUED)
                .map(d -> {
                    int out = exportedByDrug.getOrDefault(d.getId(), 0);
                    double avgDaily = Math.round(((double) out / days) * 100.0) / 100.0;
                    double daysLeft = out > 0
                            ? Math.round((d.getStockQuantity() / ((double) out / days)) * 10.0) / 10.0
                            : 999.0;
                    String risk;
                    if (d.getStockQuantity() <= 0) {
                        risk = "OUT_OF_STOCK";
                    } else if (daysLeft <= 7.0 || d.getStockQuantity() <= 10) {
                        risk = "CRITICAL";
                    } else if (daysLeft <= 14.0 || d.getStockQuantity() <= d.getMinAlertThreshold()) {
                        risk = "WARNING";
                    } else {
                        risk = "SAFE";
                    }
                    return StockForecastDto.builder()
                            .drugId(d.getId())
                            .code(d.getCode())
                            .name(d.getName())
                            .unit(d.getUnit())
                            .stockQuantity(d.getStockQuantity())
                            .minAlertThreshold(d.getMinAlertThreshold())
                            .exportedInWindow(out)
                            .avgDailyUsage(avgDaily)
                            .daysRemaining(daysLeft)
                            .riskLevel(risk)
                            .build();
                })
                .sorted(java.util.Comparator.comparingDouble(StockForecastDto::getDaysRemaining)
                        .thenComparingInt(StockForecastDto::getStockQuantity))
                .collect(Collectors.toList());
    }

    @Override
    public List<StockTransactionDto> getStockTransactions(String drugId) {
        List<StockTransaction> list = (drugId != null && !drugId.isBlank())
                ? stockTransactionRepository.findByDrugId(drugId)
                : stockTransactionRepository.findAll();

        return list.stream()
                .map(t -> StockTransactionDto.builder()
                        .id(t.getId())
                        .drugId(t.getDrugId())
                        .drugName(t.getDrugName())
                        .type(t.getType())
                        .quantityChange(t.getQuantityChange())
                        .balanceAfter(t.getBalanceAfter())
                        .reason(t.getReason())
                        .batchNumber(t.getBatchNumber())
                        .performedBy(t.getPerformedBy())
                        .timestamp(t.getTimestamp())
                        .build())
                .collect(Collectors.toList());
    }

    // =========================================================================
    // Helper Methods
    // =========================================================================

    private PharmacyDrug findDrugOrThrow(String id) {
        return pharmacyDrugRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông tin thuốc với ID: " + id));
    }

    /**
     * Kiểm tra giá nhập/giá bán và hạn sử dụng của lô thuốc (YYYY-MM-DD, phải lớn
     * hơn ngày hiện tại).
     */
    private void validateExpiryDate(String expiryDate, boolean required) {
        if (expiryDate == null || expiryDate.isBlank()) {
            if (required) {
                throw new BusinessRuleException("Hạn sử dụng (HSD) của lô thuốc không được để trống.");
            }
            return;
        }
        java.time.LocalDate parsed;
        try {
            parsed = java.time.LocalDate.parse(expiryDate.trim());
        } catch (java.time.format.DateTimeParseException e) {
            throw new BusinessRuleException("Hạn sử dụng (HSD) phải đúng định dạng YYYY-MM-DD.");
        }
        if (!parsed.isAfter(java.time.LocalDate.now())) {
            throw new BusinessRuleException(
                    "Hạn sử dụng (HSD) của lô thuốc (" + parsed + ") phải lớn hơn ngày hiện tại ("
                            + java.time.LocalDate.now() + ").");
        }
    }

    private void validatePrices(BigDecimal importPrice, BigDecimal salePrice) {
        if (importPrice != null && salePrice != null && salePrice.compareTo(importPrice) < 0) {
            throw new BusinessRuleException("Giá bán thuốc không được nhỏ hơn giá nhập");
        }
    }

    private PharmacyDrugDto mapToDto(PharmacyDrug drug) {
        boolean critical = drug.getStatus() == DrugStatus.ACTIVE && drug.getStockQuantity() <= 10;
        boolean low = drug.getStatus() == DrugStatus.ACTIVE && drug.getStockQuantity() <= drug.getMinAlertThreshold();

        return PharmacyDrugDto.builder()
                .id(drug.getId())
                .code(drug.getCode())
                .name(drug.getName())
                .activeIngredient(drug.getActiveIngredient())
                .strength(drug.getStrength())
                .unit(drug.getUnit())
                .importPrice(drug.getImportPrice())
                .salePrice(drug.getSalePrice())
                .stockQuantity(drug.getStockQuantity())
                .minAlertThreshold(drug.getMinAlertThreshold())
                .batchNumber(drug.getBatchNumber())
                .expiryDate(drug.getExpiryDate())
                .manufacturer(drug.getManufacturer())
                .status(drug.getStatus())
                .isCriticalStock(critical)
                .isLowStock(low)
                .build();
    }
}
