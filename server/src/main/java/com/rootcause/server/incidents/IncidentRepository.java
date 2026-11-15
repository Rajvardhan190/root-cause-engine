package com.rootcause.server.incidents;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface IncidentRepository extends JpaRepository<IncidentEntity, String> {

    /** All incidents in the original fixture order (active first, then recent). */
    @Query("select i from IncidentEntity i order by i.displayOrder")
    List<IncidentEntity> findAllOrdered();

    /** Incidents of these services only (one account's), in the same stable order. */
    List<IncidentEntity> findByServiceIdInOrderByDisplayOrder(java.util.Collection<String> serviceIds);

    /** Incidents for one service, in the same stable order. */
    List<IncidentEntity> findByServiceIdOrderByDisplayOrder(String serviceId);

    /** The still-open incident the monitoring engine created for a service, if any. */
    Optional<IncidentEntity> findFirstByServiceIdAndSourceAndResolvedAtIsNull(String serviceId, String source);

    /** Open incidents of one origin (the dispatcher looks for ones that still need an alert). */
    List<IncidentEntity> findBySourceAndResolvedAtIsNull(String source);

    /** Most recently started resolved incidents of one origin (to send "recovered" messages). */
    List<IncidentEntity> findBySourceAndResolvedAtIsNotNullOrderByStartedAtIsoDesc(
            String source, org.springframework.data.domain.Pageable pageable);

    /** Counts by origin, for the admin stats. */
    long countBySource(String source);

    long countBySourceAndResolvedAtIsNull(String source);

    /** Every id, so the next "INC-nnnn" number can be worked out. */
    @Query("select i.id from IncidentEntity i")
    List<String> findAllIds();

    /** Lowest display order in use (0 when empty); new incidents go below it so they list first. */
    @Query("select coalesce(min(i.displayOrder), 0) from IncidentEntity i")
    int minDisplayOrder();
}
