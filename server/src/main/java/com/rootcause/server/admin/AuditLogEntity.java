package com.rootcause.server.admin;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * One line in the admin audit log: who did what to what, and when. Written
 * whenever an admin changes something (roles, users, projects, maintenance),
 * so there is always a record. Table auto-created by ddl-auto=update.
 */
@Entity
@Table(name = "audit_log")
public class AuditLogEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Email of the admin who did it. */
    @Column(nullable = false)
    private String actor;

    /** Short code such as USER_ROLE_CHANGED or PROJECT_DELETED. */
    @Column(nullable = false, length = 40)
    private String action;

    /** What it was done to (a user's email, a project's name, ...). */
    @Column(length = 255)
    private String target;

    /** Plain-English detail, e.g. "user -> admin". */
    @Column(length = 500)
    private String detail;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AuditLogEntity() {
        // Required by JPA.
    }

    public AuditLogEntity(String actor, String action, String target, String detail) {
        this.actor = actor;
        this.action = action;
        this.target = target;
        this.detail = detail;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getActor() { return actor; }
    public String getAction() { return action; }
    public String getTarget() { return target; }
    public String getDetail() { return detail; }
    public Instant getCreatedAt() { return createdAt; }
}
