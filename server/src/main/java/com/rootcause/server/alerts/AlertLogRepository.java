package com.rootcause.server.alerts;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface AlertLogRepository extends JpaRepository<AlertLogEntity, Long> {

    List<AlertLogEntity> findAllByOrderByCreatedAtDesc(Pageable pageable);

    /** How many alerts were actually delivered since a moment (admin console). */
    long countByStatusAndCreatedAtAfter(String status, Instant since);

    /** How many messages of one kind (e.g. TEST) a channel was sent since a moment. */
    long countByChannelIdAndEventAndCreatedAtAfter(Long channelId, String event, Instant since);

    /** One account's history: what went to its channels, plus decisions about its own services ("covered"). */
    @Query("select l from AlertLogEntity l where l.channelId in :channelIds "
            + "or (l.channelId is null and l.serviceId in :serviceIds) order by l.createdAt desc")
    List<AlertLogEntity> historyFor(@Param("channelIds") java.util.Collection<Long> channelIds,
                                    @Param("serviceIds") java.util.Collection<String> serviceIds, Pageable pageable);

    /** Has anything at all been decided for this incident and event (sent, covered, throttled, failed)? */
    boolean existsByIncidentIdAndEvent(String incidentId, String event);

    /** The successful sends of one kind of event for an incident. */
    List<AlertLogEntity> findByIncidentIdAndEventAndStatus(String incidentId, String event, String status);

    /** Has this channel already been told about this incident's event successfully? */
    boolean existsByChannelIdAndIncidentIdAndEventAndStatus(Long channelId, String incidentId, String event, String status);

    /** Has anything (sent or failed) been recorded for this channel, incident and event? */
    boolean existsByChannelIdAndIncidentIdAndEvent(Long channelId, String incidentId, String event);

    /** Did this part trigger a successful alert to this channel recently? (flapping protection) */
    @Query("select count(l) > 0 from AlertLogEntity l where l.channelId = :channelId and l.serviceId = :serviceId "
            + "and l.event = 'OPENED' and l.status = 'SENT' and l.createdAt >= :since")
    boolean sentRecently(@Param("channelId") Long channelId, @Param("serviceId") String serviceId,
                         @Param("since") Instant since);
}
