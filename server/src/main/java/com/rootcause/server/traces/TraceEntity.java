package com.rootcause.server.traces;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.Instant;

/** One request path an app reported: its total time and its spans (stored as JSON). Kept for 7 days. */
@Entity
@Table(name = "traces", indexes = @Index(name = "idx_traces_time", columnList = "started_at"))
public class TraceEntity {

    @Id
    @Column(length = 40)
    private String id;

    /** The service that reported the trace (its entry point). */
    @Column(name = "service_id", nullable = false)
    private String serviceId;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "duration_ms", nullable = false)
    private int durationMs;

    @Column(name = "failed", nullable = false)
    private boolean failed;

    @Column(name = "spans_json", nullable = false, length = 20000)
    private String spansJson;

    protected TraceEntity() {
        // Required by JPA.
    }

    public TraceEntity(String id, String serviceId, String name, Instant startedAt, int durationMs, boolean failed,
                       String spansJson) {
        this.id = id;
        this.serviceId = serviceId;
        this.name = name;
        this.startedAt = startedAt;
        this.durationMs = durationMs;
        this.failed = failed;
        this.spansJson = spansJson;
    }

    public String getId() { return id; }
    public String getServiceId() { return serviceId; }
    public String getName() { return name; }
    public Instant getStartedAt() { return startedAt; }
    public int getDurationMs() { return durationMs; }
    public boolean isFailed() { return failed; }
    public String getSpansJson() { return spansJson; }
}
