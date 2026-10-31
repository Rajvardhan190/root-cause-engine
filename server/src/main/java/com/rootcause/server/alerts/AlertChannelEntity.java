package com.rootcause.server.alerts;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Somewhere alerts are sent: a Discord channel, a Telegram chat, or an email
 * address. The secret part (the webhook link, the bot token and chat, or the
 * address) is stored encrypted; only a short masked hint is kept in readable
 * form, for display. Table auto-created by ddl-auto=update.
 */
@Entity
@Table(name = "alert_channels")
public class AlertChannelEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** "discord", "telegram" or "email". */
    @Column(nullable = false, length = 16)
    private String kind;

    /** A label the person chose, e.g. "Team Discord". */
    @Column(nullable = false, length = 80)
    private String name;

    /** The secret destination, encrypted with {@link SecretBox}. */
    @Column(name = "target_encrypted", nullable = false, columnDefinition = "text")
    private String targetEncrypted;

    /** A masked, safe-to-show description, e.g. "Discord webhook ending …a1b2". */
    @Column(name = "target_hint", nullable = false, length = 160)
    private String targetHint;

    @Column(nullable = false)
    private boolean enabled = true;

    /** Email of the account that created it. */
    @Column(name = "created_by", nullable = false)
    private String createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    /** Result of the last attempt to send: "ok" or "failed" (null = never tried). */
    @Column(name = "last_status", length = 16)
    private String lastStatus;

    /** Plain-English detail of the last failure (never contains the secret). */
    @Column(name = "last_detail", length = 300)
    private String lastDetail;

    @Column(name = "last_at")
    private Instant lastAt;

    protected AlertChannelEntity() {
        // Required by JPA.
    }

    public AlertChannelEntity(String kind, String name, String targetEncrypted, String targetHint, String createdBy) {
        this.kind = kind;
        this.name = name;
        this.targetEncrypted = targetEncrypted;
        this.targetHint = targetHint;
        this.createdBy = createdBy;
        this.createdAt = Instant.now();
        this.enabled = true;
    }

    public Long getId() { return id; }
    public String getKind() { return kind; }
    public String getName() { return name; }
    public String getTargetEncrypted() { return targetEncrypted; }
    public String getTargetHint() { return targetHint; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public String getCreatedBy() { return createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public String getLastStatus() { return lastStatus; }
    public String getLastDetail() { return lastDetail; }
    public Instant getLastAt() { return lastAt; }

    /** Remember how the last attempt to send went. */
    public void recordResult(boolean ok, String detail) {
        this.lastStatus = ok ? "ok" : "failed";
        this.lastDetail = ok ? null : (detail == null ? null : detail.substring(0, Math.min(detail.length(), 300)));
        this.lastAt = Instant.now();
    }
}
