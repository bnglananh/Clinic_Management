package vn.clinic.repository;

import vn.clinic.model.Icd10Code;

import java.util.List;

public interface Icd10Repository {
    List<Icd10Code> findAll();
    List<Icd10Code> search(String query);
}
