package com.rootcause.server.incidents;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.Instant;

/** A note someone wrote on an incident ("restarted the database", "waiting on the host"). */
@Entity
@Table(name = "incident_notes", indexes = @Index(name = "idx_notes_incident", columnList = "incident_id, id"))
public class IncidentNoteEntity {

    public static final int MAX_LENGTH = 2000;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "incident_id", nullable = false, length = 40)
    private String incidentId;

    @Column(name = "author", nullable = false)
    private String author;

    @Column(name = "text", nullable = false, length = MAX_LENGTH)
    private String text;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected IncidentNoteEntity() {
        // Required by JPA.
    }

    public IncidentNoteEntity(String incidentId, String author, String text, Instant createdAt) {
        this.incidentId = incidentId;
        this.author = author;
        this.text = text;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public String getIncidentId() { return incidentId; }
    public String getAuthor() { return author; }
    public String getText() { return text; }
    public Instant getCreatedAt() { return createdAt; }
}
