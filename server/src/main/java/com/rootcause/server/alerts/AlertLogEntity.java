package com.rootcause.server.alerts;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * One line of alert history: what was decided or sent for an incident. It is
 * both the record people read ("Recent alerts") and the memory the dispatcher
 * uses to avoid sending the same alert twice, even after a restart.
 *
 * status: SENT, FAILED (could not be delivered), COVERED (another alert already
 * explains this incident) or THROTTLED (the same part alerted a moment ago).
 * Table auto-created by ddl-auto=update.
 */
@Entity
@Table(name = "alert_log", indexes = {
        @Index(name = "idx_alert_log_incident", columnList = "incident_id, event"),
        @Index(name = "idx_alert_log_service", columnList = "service_id, created_at")
})
public class AlertLogEntity {

    public static final String OPENED = "OPENED";
    public static final String RESOLVED = "RESOLVED";
    public static final String TEST = "TEST";

    public static final String SENT = "SENT";
    public static final String FAILED = "FAILED";
    public static final String COVERED = "COVERED";
    public static final String THROTTLED = "THROTTLED";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** The channel it went to; null when no message was sent (covered by another alert). */
    @Column(name = "channel_id")
    private Long channelId;

    @Column(name = "channel_name", length = 80)
    private String channelName;

    @Column(name = "incident_id", length = 40)
    private String incidentId;

    @Column(name = "service_id")
    private String serviceId;

    @Column(nullable = false, length = 16)
    private String event;

    @Column(nullable = false, length = 16)
    private String status;

    @Column(length = 500)
    private String detail;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AlertLogEntity() {
        // Required by JPA.
    }

    public AlertLogEntity(Long channelId, String channelName, String incidentId, String serviceId,
                          String event, String status, String detail) {
        this.channelId = channelId;
        this.channelName = channelName;
        this.incidentId = incidentId;
        this.serviceId = serviceId;
        this.event = event;
        this.status = status;
        this.detail = detail == null ? null : detail.substring(0, Math.min(detail.length(), 500));
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getChannelId() { return channelId; }
    public String getChannelName() { return channelName; }
    public String getIncidentId() { return incidentId; }
    public String getServiceId() { return serviceId; }
    public String getEvent() { return event; }
    public String getStatus() { return status; }
    public String getDetail() { return detail; }
    public Instant getCreatedAt() { return createdAt; }

    /** Only for the demo company's past history. */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
