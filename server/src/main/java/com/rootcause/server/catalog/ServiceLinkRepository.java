package com.rootcause.server.catalog;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

public interface ServiceLinkRepository extends JpaRepository<ServiceLinkEntity, Long> {

    Optional<ServiceLinkEntity> findByFromServiceIdAndToServiceId(String fromServiceId, String toServiceId);

    boolean existsByFromServiceIdAndToServiceId(String fromServiceId, String toServiceId);

    /** Remove every link that touches a service (used when the service is deleted). */
    @Transactional
    @Modifying
    @Query("delete from ServiceLinkEntity l where l.fromServiceId = :id or l.toServiceId = :id")
    void deleteAllTouching(@Param("id") String serviceId);
}
