package com.rootcause.server.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.ColumnDefault;

/**
 * One instrumented service in the inventory — the real-database version of
 * what used to live in the frontend's `services-mock.ts`.
 *
 * The id is the service's slug ("api-gateway", "checkout-api", …), used as
 * the natural primary key so cross-page links by id keep working. The
 * recent-activity feed is stored as a JSON string (recent_activity_json) and
 * passed straight back to the frontend as an array — it's display-only data,
 * so there's no need to model each signal as its own table for this
 * milestone. Table auto-created by ddl-auto=update.
 */
@Entity
@Table(name = "services")
public class ServiceEntity {

    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String category;

    @Column(nullable = false, length = 1000)
    private String description;

    @Column(nullable = false)
    private String status;

    @Column(name = "uptime_pct_30d", nullable = false)
    private double uptimePct30d;

    @Column(name = "latency_ms", nullable = false)
    private int latencyMs;

    @Column(name = "latency_p95_ms", nullable = false)
    private int latencyP95Ms;

    @Column(name = "error_rate_pct", nullable = false)
    private double errorRatePct;

    @Column(name = "requests_per_sec", nullable = false)
    private double requestsPerSec;

    /** ISO timestamp string, or null if the service has had no incidents. */
    @Column(name = "last_incident_at")
    private String lastIncidentAt;

    /** The recentActivity array, stored verbatim as JSON. */
    @Column(name = "recent_activity_json", columnDefinition = "text")
    private String recentActivityJson;

    /** Preserves the original catalog order for a stable default selection. */
    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    // --- Live monitoring (null/zero for the seeded demo services) ---

    /** When set, this is a real URL the backend pings on a timer. Its
     *  status/latency/uptime below then reflect real measurements, not seed
     *  data. Null = a static demo service. */
    @Column(name = "health_check_url", length = 2048)
    private String healthCheckUrl;

    /** ISO timestamp of the most recent check, or null if never checked. */
    @Column(name = "last_checked_at")
    private String lastCheckedAt;

    /** Total checks run and how many found it up — used to compute real uptime.
     *  The "default 0" lets these NOT NULL columns be added to the already-
     *  populated services table (existing rows get 0). */
    @Column(name = "check_count", nullable = false, columnDefinition = "bigint not null default 0")
    private long checkCount;

    @Column(name = "up_count", nullable = false, columnDefinition = "bigint not null default 0")
    private long upCount;

    /** How the URL is checked: "HTTP" (a web GET, the default) or "TCP" (open a
     *  socket to host:port — used for things that don't speak web, like the
     *  PostgreSQL database). The default lets this column be added to the
     *  already-populated table with existing rows treated as HTTP. */
    @Column(name = "check_type", nullable = false, length = 16)
    @ColumnDefault("'HTTP'")
    private String checkType = "HTTP";

    /** True for the ten seeded demo services. They can't be deleted via the API
     *  and don't show in the add/remove Live monitors panel, even when they're
     *  wired to a real health check (Authentication Service, Database). */
    @Column(name = "builtin", nullable = false, columnDefinition = "boolean not null default false")
    private boolean builtin;

    /** When true the scheduler skips this service (monitoring is paused). The
     *  default lets this column be added to the already-populated table. */
    @Column(name = "paused", nullable = false, columnDefinition = "boolean not null default false")
    private boolean paused;

    /** Part of the sample data (the made-up Acme Shop): not counted against the plan, removable in one go. */
    @Column(name = "sample", nullable = false, columnDefinition = "boolean not null default false")
    private boolean sample;

    public boolean isSample() {
        return sample;
    }

    public void setSample(boolean sample) {
        this.sample = sample;
    }

    /** SHA-256 (hex) of the secret API key an app uses to push data to this
     *  service via POST /api/ingest. Only the hash is stored; the key itself is
     *  shown once when generated. Null = push is not enabled. */
    @Column(name = "ingest_key_hash", length = 64)
    private String ingestKeyHash;

    /** How often the backend checks this service, in seconds (15 seconds up to 30 minutes). */
    @Column(name = "check_interval_seconds", nullable = false)
    @ColumnDefault("15")
    private int checkIntervalSeconds = 15;

    /** Website checks only: the exact status code that counts as "up" (for example 200).
     *  Null means any 2xx or 3xx counts. */
    @Column(name = "expected_status")
    private Integer expectedStatus;

    /** Website checks only: a word or phrase the page must contain to count as "up". Null = no check. */
    @Column(name = "keyword", length = 200)
    private String keyword;

    /** The account this service belongs to (its email, lower case). Only that account can see or change it. */
    @Column(name = "owner", length = 255)
    private String owner;

    /** HTTPS websites only: when the site's security certificate expires (ISO time), from the last check. */
    @Column(name = "cert_expires_at", length = 40)
    private String certExpiresAt;

    /** Who issued that certificate (for example "Let's Encrypt"). */
    @Column(name = "cert_issuer", length = 200)
    private String certIssuer;

    /** The uptime the owner aims for, in percent (for example 99.9). Null = no target set. */
    @Column(name = "uptime_target")
    private Double uptimeTarget;

    public String getOwner() {
        return owner;
    }

    public void setOwner(String owner) {
        this.owner = owner;
    }

    public String getCertExpiresAt() {
        return certExpiresAt;
    }

    public String getCertIssuer() {
        return certIssuer;
    }

    public void setCertificate(String expiresAt, String issuer) {
        this.certExpiresAt = expiresAt;
        this.certIssuer = issuer;
    }

    public Double getUptimeTarget() {
        return uptimeTarget;
    }

    public void setUptimeTarget(Double uptimeTarget) {
        this.uptimeTarget = uptimeTarget;
    }

    /** Latest machine numbers reported by the small server agent (percent, 0-100). Null = never reported. */
    @Column(name = "cpu_percent")
    private Double cpuPercent;

    @Column(name = "memory_percent")
    private Double memoryPercent;

    @Column(name = "disk_percent")
    private Double diskPercent;

    /** ISO time of the last machine report. */
    @Column(name = "metrics_at", length = 40)
    private String metricsAt;

    public Double getCpuPercent() {
        return cpuPercent;
    }

    public Double getMemoryPercent() {
        return memoryPercent;
    }

    public Double getDiskPercent() {
        return diskPercent;
    }

    public String getMetricsAt() {
        return metricsAt;
    }

    public void setMachineMetrics(Double cpu, Double memory, Double disk, String at) {
        this.cpuPercent = cpu;
        this.memoryPercent = memory;
        this.diskPercent = disk;
        this.metricsAt = at;
    }

    /** The project (a customer's website or app setup) this service belongs to,
     *  or null for a service added on its own. */
    @Column(name = "project")
    private String project;

    /** Which part of a project this is: "frontend", "app", "backend", "server"
     *  or "database"; null for a service added on its own. Used later to
     *  reason about causes (e.g. a database failing before its backend). */
    @Column(name = "role", length = 16)
    private String role;

    protected ServiceEntity() {
        // Required by JPA.
    }

    public int getCheckIntervalSeconds() {
        return checkIntervalSeconds;
    }

    public void setCheckIntervalSeconds(int checkIntervalSeconds) {
        this.checkIntervalSeconds = checkIntervalSeconds;
    }

    public Integer getExpectedStatus() {
        return expectedStatus;
    }

    public void setExpectedStatus(Integer expectedStatus) {
        this.expectedStatus = expectedStatus;
    }

    public String getKeyword() {
        return keyword;
    }

    public void setKeyword(String keyword) {
        this.keyword = keyword;
    }

    public String getProject() {
        return project;
    }

    public void setProject(String project) {
        this.project = project;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public String getIngestKeyHash() {
        return ingestKeyHash;
    }

    public void setIngestKeyHash(String ingestKeyHash) {
        this.ingestKeyHash = ingestKeyHash;
    }

    /** True when an app has been connected with an API key. */
    public boolean isPushEnabled() {
        return ingestKeyHash != null && !ingestKeyHash.isBlank();
    }

    public boolean isPaused() {
        return paused;
    }

    public void setPaused(boolean paused) {
        this.paused = paused;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public double getUptimePct30d() {
        return uptimePct30d;
    }

    public void setUptimePct30d(double uptimePct30d) {
        this.uptimePct30d = uptimePct30d;
    }

    public int getLatencyMs() {
        return latencyMs;
    }

    public void setLatencyMs(int latencyMs) {
        this.latencyMs = latencyMs;
    }

    public int getLatencyP95Ms() {
        return latencyP95Ms;
    }

    public void setLatencyP95Ms(int latencyP95Ms) {
        this.latencyP95Ms = latencyP95Ms;
    }

    public double getErrorRatePct() {
        return errorRatePct;
    }

    public void setErrorRatePct(double errorRatePct) {
        this.errorRatePct = errorRatePct;
    }

    public double getRequestsPerSec() {
        return requestsPerSec;
    }

    public void setRequestsPerSec(double requestsPerSec) {
        this.requestsPerSec = requestsPerSec;
    }

    public String getLastIncidentAt() {
        return lastIncidentAt;
    }

    public void setLastIncidentAt(String lastIncidentAt) {
        this.lastIncidentAt = lastIncidentAt;
    }

    public String getRecentActivityJson() {
        return recentActivityJson;
    }

    public void setRecentActivityJson(String recentActivityJson) {
        this.recentActivityJson = recentActivityJson;
    }

    public int getDisplayOrder() {
        return displayOrder;
    }

    public void setDisplayOrder(int displayOrder) {
        this.displayOrder = displayOrder;
    }

    public String getHealthCheckUrl() {
        return healthCheckUrl;
    }

    public void setHealthCheckUrl(String healthCheckUrl) {
        this.healthCheckUrl = healthCheckUrl;
    }

    public String getLastCheckedAt() {
        return lastCheckedAt;
    }

    public void setLastCheckedAt(String lastCheckedAt) {
        this.lastCheckedAt = lastCheckedAt;
    }

    public long getCheckCount() {
        return checkCount;
    }

    public void setCheckCount(long checkCount) {
        this.checkCount = checkCount;
    }

    public long getUpCount() {
        return upCount;
    }

    public void setUpCount(long upCount) {
        this.upCount = upCount;
    }

    public String getCheckType() {
        return checkType;
    }

    public void setCheckType(String checkType) {
        this.checkType = checkType;
    }

    public boolean isBuiltin() {
        return builtin;
    }

    public void setBuiltin(boolean builtin) {
        this.builtin = builtin;
    }

    /** True when this row is a real, pinged URL rather than static demo data. */
    public boolean isMonitored() {
        return healthCheckUrl != null && !healthCheckUrl.isBlank();
    }
}
