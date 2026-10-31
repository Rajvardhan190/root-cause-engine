package com.rootcause.server.logs;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.Instant;

/** One reading of a machine's CPU / memory / disk use (percent), for the Metrics page charts. Kept for 7 days. */
@Entity
@Table(name = "machine_samples", indexes = @Index(name = "idx_samples_service_time", columnList = "service_id, sampled_at"))
public class MachineSampleEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "service_id", nullable = false)
    private String serviceId;

    @Column(name = "sampled_at", nullable = false)
    private Instant sampledAt;

    @Column(name = "cpu")
    private Double cpu;

    @Column(name = "memory")
    private Double memory;

    @Column(name = "disk")
    private Double disk;

    protected MachineSampleEntity() {
        // Required by JPA.
    }

    public MachineSampleEntity(String serviceId, Instant sampledAt, Double cpu, Double memory, Double disk) {
        this.serviceId = serviceId;
        this.sampledAt = sampledAt;
        this.cpu = cpu;
        this.memory = memory;
        this.disk = disk;
    }

    public String getServiceId() { return serviceId; }
    public Instant getSampledAt() { return sampledAt; }
    public Double getCpu() { return cpu; }
    public Double getMemory() { return memory; }
    public Double getDisk() { return disk; }
}
