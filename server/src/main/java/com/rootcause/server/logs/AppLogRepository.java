package com.rootcause.server.logs;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface AppLogRepository extends JpaRepository<AppLogEntity, Long> {

    List<AppLogEntity> findByServiceIdOrderByIdDesc(String serviceId, Pageable pageable);

    List<AppLogEntity> findByServiceIdInOrderByIdDesc(Collection<String> serviceIds, Pageable pageable);

    List<AppLogEntity> findByServiceIdAndLevelInOrderByIdDesc(String serviceId, Collection<String> levels, Pageable pageable);

    @Transactional
    @Modifying
    @Query("delete from AppLogEntity l where l.serviceId = :id")
    void deleteForService(@Param("id") String serviceId);

    @Transactional
    @Modifying
    @Query("delete from AppLogEntity l where l.createdAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
