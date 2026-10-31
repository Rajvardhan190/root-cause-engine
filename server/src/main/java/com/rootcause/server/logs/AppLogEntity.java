package com.rootcause.server.logs;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.Instant;

/** One log line an app reported about itself. Kept for 7 days. */
@Entity
@Table(name = "app_logs", indexes = @Index(name = "idx_logs_service_id", columnList = "service_id, id"))
public class AppLogEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "service_id", nullable = false)
    private String serviceId;

    @Column(name = "level", nullable = false, length = 10)
    private String level;

    @Column(name = "message", nullable = false, length = 1000)
    private String message;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AppLogEntity() {
        // Required by JPA.
    }

    public AppLogEntity(String serviceId, String level, String message, Instant createdAt) {
        this.serviceId = serviceId;
        this.level = level;
        this.message = message;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public String getServiceId() { return serviceId; }
    public String getLevel() { return level; }
    public String getMessage() { return message; }
    public Instant getCreatedAt() { return createdAt; }
}
