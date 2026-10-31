package com.rootcause.server.signals;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * One raw signal event — the real-database version of what used to live in the
 * frontend's `signals-mock.ts`. The id ("sig-1") is the primary key so links by
 * id (e.g. an investigation's related signals) keep working. Read-only for now.
 * Table auto-created by ddl-auto=update.
 *
 * Column names avoid the SQL words "timestamp" and "type".
 */
@Entity
@Table(name = "signals")
public class SignalEntity {

    @Id
    private String id;

    /** Display string shown in the UI (e.g. "14:41:22"). */
    @Column(name = "signal_time", nullable = false)
    private String timestamp;

    /** Canonical service id, e.g. "checkout-api". */
    @Column(nullable = false)
    private String source;

    @Column(name = "signal_type", nullable = false)
    private String type;

    @Column(nullable = false, length = 1000)
    private String description;

    /** One of the shared Status values: healthy/warning/critical/info/unknown. */
    @Column(nullable = false)
    private String severity;

    /** Preserves the original fixture order. */
    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    protected SignalEntity() {
        // Required by JPA.
    }

    /** Build a new signal from outside this package (e.g. pushed by a connected app). */
    public static SignalEntity create(String id, String timestamp, String source, String type,
                                      String description, String severity, int displayOrder) {
        SignalEntity e = new SignalEntity();
        e.id = id;
        e.timestamp = timestamp;
        e.source = source;
        e.type = type;
        e.description = description;
        e.severity = severity;
        e.displayOrder = displayOrder;
        return e;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTimestamp() { return timestamp; }
    public void setTimestamp(String timestamp) { this.timestamp = timestamp; }

    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }

    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
}
