package com.rootcause.server.logs;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

public interface MachineSampleRepository extends JpaRepository<MachineSampleEntity, Long> {

    List<MachineSampleEntity> findByServiceIdAndSampledAtAfterOrderBySampledAtAsc(String serviceId, Instant since);

    @Transactional
    @Modifying
    @Query("delete from MachineSampleEntity s where s.serviceId = :id")
    void deleteForService(@Param("id") String serviceId);

    @Transactional
    @Modifying
    @Query("delete from MachineSampleEntity s where s.sampledAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
