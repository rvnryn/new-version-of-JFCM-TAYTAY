package com.jfcm.portal.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.jfcm.portal.entity.GoogleDriveToken;

public interface GoogleDriveTokenRepository extends JpaRepository<GoogleDriveToken, Long> {
    Optional<GoogleDriveToken> findByUserIdAndLibrary(Long userId, String library);
}
