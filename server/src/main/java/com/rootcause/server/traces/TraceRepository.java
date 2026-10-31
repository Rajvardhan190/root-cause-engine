package com.rootcause.server.traces;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

public interface TraceRepository extends JpaRepository<TraceEntity, String> {

    List<TraceEntity> findAllByOrderByStartedAtDesc(Pageable pageable);

    List<TraceEntity> findByServiceIdInOrderByStartedAtDesc(java.util.Collection<String> serviceIds, Pageable pageable);

    @Transactional
    @Modifying
    @Query("delete from TraceEntity t where t.serviceId = :id")
    void deleteForService(@Param("id") String serviceId);

    @Transactional
    @Modifying
    @Query("delete from TraceEntity t where t.startedAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
