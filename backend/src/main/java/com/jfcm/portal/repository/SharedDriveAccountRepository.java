package com.jfcm.portal.repository;

import com.jfcm.portal.entity.SharedDriveAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SharedDriveAccountRepository extends JpaRepository<SharedDriveAccount, Long> {

    Optional<SharedDriveAccount> findByGoogleEmail(String googleEmail);

    List<SharedDriveAccount> findAllByActiveTrue();

    List<SharedDriveAccount> findAllByOrderByGoogleEmailAsc();
}
