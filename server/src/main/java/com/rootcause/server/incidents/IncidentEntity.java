package com.rootcause.server.incidents;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.ColumnDefault;

/**
 * One incident — active or resolved — the real-database version of what used
 * to live in the frontend's `incidents-mock.ts`.
 *
 * The id is the human-readable ticket number ("INC-4471"), used as the natural
 * primary key so links by id keep working everywhere (Overview, Incidents
 * list, incident detail, Root Cause). This is read-only data for now: the API
 * only reads incidents, it doesn't create or change them. Table auto-created
 * by ddl-auto=update.
 */
@Entity
@Table(name = "incidents")
public class IncidentEntity {

    @Id
    private String id;

    /** One of the shared Status values: healthy/warning/critical/info/unknown. */
    @Column(nullable = false)
    private String severity;

    @Column(nullable = false, length = 500)
    private String title;

    @Column(name = "service_id", nullable = false)
    private String serviceId;

    @Column(name = "service_name", nullable = false)
    private String serviceName;

    /** Display string shown in the UI (e.g. "14:32" or "2026-08-20 02:00"). */
    @Column(name = "started_at", nullable = false)
    private String startedAt;

    /** ISO timestamp used for sorting; startedAt stays as the display string. */
    @Column(name = "started_at_iso", nullable = false)
    private String startedAtIso;

    /** ISO timestamp, or null while the incident is still open. */
    @Column(name = "resolved_at")
    private String resolvedAt;

    /** Investigating / Identified / Monitoring / Resolved. */
    @Column(name = "workflow_status", nullable = false)
    private String workflowStatus;

    /** Low / Medium / High. */
    @Column(nullable = false)
    private String impact;

    @Column(nullable = false, length = 1000)
    private String description;

    /** Preserves the original fixture order (active first, then by recency). */
    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    /** "auto" = opened by the monitoring engine from a real outage; "sample" =
     *  one of the seeded demo incidents. The default lets this column be added
     *  to the already-populated table (existing rows are the samples). */
    @Column(name = "source", nullable = false, length = 16)
    @ColumnDefault("'sample'")
    private String source = "sample";

    /** When someone said "I'm on it" (ISO time), and who. Null until acknowledged. */
    @Column(name = "acknowledged_at", length = 40)
    private String acknowledgedAt;

    @Column(name = "acknowledged_by", length = 255)
    private String acknowledgedBy;

    public String getAcknowledgedAt() {
        return acknowledgedAt;
    }

    public String getAcknowledgedBy() {
        return acknowledgedBy;
    }

    public void acknowledge(String at, String by) {
        this.acknowledgedAt = at;
        this.acknowledgedBy = by;
    }

    protected IncidentEntity() {
        // Required by JPA.
    }

    /** Public so IncidentService (same package) and the seeder can build rows; kept explicit for clarity. */
    public static IncidentEntity blank() {
        return new IncidentEntity();
    }

    public String getSource() {
        return source;
    }

    public void setSource(String source) {
        this.source = source;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getSeverity() {
        return severity;
    }

    public void setSeverity(String severity) {
        this.severity = severity;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getServiceId() {
        return serviceId;
    }

    public void setServiceId(String serviceId) {
        this.serviceId = serviceId;
    }

    public String getServiceName() {
        return serviceName;
    }

    public void setServiceName(String serviceName) {
        this.serviceName = serviceName;
    }

    public String getStartedAt() {
        return startedAt;
    }

    public void setStartedAt(String startedAt) {
        this.startedAt = startedAt;
    }

    public String getStartedAtIso() {
        return startedAtIso;
    }

    public void setStartedAtIso(String startedAtIso) {
        this.startedAtIso = startedAtIso;
    }

    public String getResolvedAt() {
        return resolvedAt;
    }

    public void setResolvedAt(String resolvedAt) {
        this.resolvedAt = resolvedAt;
    }

    public String getWorkflowStatus() {
        return workflowStatus;
    }

    public void setWorkflowStatus(String workflowStatus) {
        this.workflowStatus = workflowStatus;
    }

    public String getImpact() {
        return impact;
    }

    public void setImpact(String impact) {
        this.impact = impact;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public int getDisplayOrder() {
        return displayOrder;
    }

    public void setDisplayOrder(int displayOrder) {
        this.displayOrder = displayOrder;
    }
}
