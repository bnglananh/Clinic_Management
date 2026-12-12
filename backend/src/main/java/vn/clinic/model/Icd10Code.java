package vn.clinic.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Danh mục mã bệnh quốc tế ICD-10 lưu trong MongoDB (collection icd10_codes). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Icd10Code {
    private String id;
    private String code;
    private String nameVi;
    private String nameEn;
    private String chapter;
}
