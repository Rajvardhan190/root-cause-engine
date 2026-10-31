package com.rootcause.server.catalog;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

public interface CheckResultRepository extends JpaRepository<CheckResultEntity, Long> {

    /** Newest-first checks for one service (pass PageRequest.of(0, n) to limit). */
    List<CheckResultEntity> findByServiceIdOrderByCheckedAtDesc(String serviceId, Pageable pageable);

    /** Oldest-first checks from {@code since} on (used by the cause finder to read a service's history). */
    List<CheckResultEntity> findByServiceIdAndCheckedAtAfterOrderByCheckedAtAsc(
            String serviceId, Instant since, Pageable pageable);

    @Query("select count(c) from CheckResultEntity c where c.serviceId = :id and c.checkedAt >= :since")
    long countSince(@Param("id") String serviceId, @Param("since") Instant since);

    @Query("select count(c) from CheckResultEntity c where c.serviceId = :id and c.up = true and c.checkedAt >= :since")
    long countUpSince(@Param("id") String serviceId, @Param("since") Instant since);

    @Transactional
    @Modifying
    @Query("delete from CheckResultEntity c where c.serviceId = :id")
    void deleteForService(@Param("id") String serviceId);

    @Transactional
    @Modifying
    @Query("delete from CheckResultEntity c where c.checkedAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
