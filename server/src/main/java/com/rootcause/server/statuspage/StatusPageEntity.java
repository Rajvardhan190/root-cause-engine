package com.rootcause.server.statuspage;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * A project's public status page: the link anyone can open, without logging
 * in, to see whether the project is up. It can be switched off at any time,
 * and the link then stops working. Table auto-created by ddl-auto=update.
 */
@Entity
@Table(name = "status_pages", uniqueConstraints = @jakarta.persistence.UniqueConstraint(
        name = "uk_status_pages_owner_project", columnNames = {"owner", "project"}))
public class StatusPageEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** The project this page shows (one page per project of each account). */
    @Column(nullable = false)
    private String project;

    /** The account the project belongs to (its email, lower case). */
    @Column(name = "owner")
    private String owner;

    /** The part of the public link, e.g. "my-shop-a1b2c3". */
    @Column(nullable = false, unique = true, length = 60)
    private String slug;

    @Column(nullable = false)
    private boolean enabled;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected StatusPageEntity() {
        // Required by JPA.
    }

    public StatusPageEntity(String owner, String project, String slug, boolean enabled) {
        this.owner = owner;
        this.project = project;
        this.slug = slug;
        this.enabled = enabled;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getProject() { return project; }
    public String getOwner() { return owner; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public Instant getCreatedAt() { return createdAt; }
}
