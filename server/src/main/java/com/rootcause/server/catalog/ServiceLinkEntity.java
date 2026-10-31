package com.rootcause.server.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * One "depends on" connection between two services: {@code fromServiceId}
 * depends on {@code toServiceId} (for example Website -> Backend, or
 * Backend -> Database). This chain is what lets the engine work out that a
 * failing website was really caused by a failing database further down.
 * Table auto-created by ddl-auto=update.
 */
@Entity
@Table(name = "service_links",
        uniqueConstraints = @UniqueConstraint(name = "uq_service_link", columnNames = {"from_service_id", "to_service_id"}))
public class ServiceLinkEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** The service that depends on the other one (the caller). */
    @Column(name = "from_service_id", nullable = false)
    private String fromServiceId;

    /** The service that is depended on (the dependency). */
    @Column(name = "to_service_id", nullable = false)
    private String toServiceId;

    protected ServiceLinkEntity() {
        // Required by JPA.
    }

    public ServiceLinkEntity(String fromServiceId, String toServiceId) {
        this.fromServiceId = fromServiceId;
        this.toServiceId = toServiceId;
    }

    public Long getId() { return id; }
    public String getFromServiceId() { return fromServiceId; }
    public String getToServiceId() { return toServiceId; }
}
