package com.rootcause.server.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * One real health check of one service: when it ran, whether it came back up,
 * and how long it took. These rows are the history behind the sparklines, the
 * 30-day uptime, the p95 latency, the error rate and the history feed.
 * Table auto-created by ddl-auto=update. Rows older than 30 days are pruned.
 */
@Entity
@Table(name = "service_checks", indexes = @Index(name = "idx_checks_service_time", columnList = "service_id, checked_at"))
public class CheckResultEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "service_id", nullable = false)
    private String serviceId;

    @Column(name = "checked_at", nullable = false)
    private Instant checkedAt;

    @Column(name = "is_up", nullable = false)
    private boolean up;

    @Column(name = "latency_ms", nullable = false)
    private int latencyMs;

    protected CheckResultEntity() {
        // Required by JPA.
    }

    public CheckResultEntity(String serviceId, Instant checkedAt, boolean up, int latencyMs) {
        this.serviceId = serviceId;
        this.checkedAt = checkedAt;
        this.up = up;
        this.latencyMs = latencyMs;
    }

    public Long getId() { return id; }
    public String getServiceId() { return serviceId; }
    public Instant getCheckedAt() { return checkedAt; }
    public boolean isUp() { return up; }
    public int getLatencyMs() { return latencyMs; }
}
