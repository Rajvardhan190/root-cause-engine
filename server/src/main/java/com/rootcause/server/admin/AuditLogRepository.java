package com.rootcause.server.admin;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AuditLogRepository extends JpaRepository<AuditLogEntity, Long> {

    /** Newest entries first (pass PageRequest.of(0, n) to limit). */
    List<AuditLogEntity> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
