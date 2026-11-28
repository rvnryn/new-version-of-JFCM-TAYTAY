package com.jfcm.portal.repository;

import com.jfcm.portal.entity.MaterialFile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MaterialFileRepository extends JpaRepository<MaterialFile, Long> {

    List<MaterialFile> findAllByLibraryOrderByCreatedAtDesc(String library);

    Optional<MaterialFile> findByLibraryAndFileId(String library, String fileId);
}
