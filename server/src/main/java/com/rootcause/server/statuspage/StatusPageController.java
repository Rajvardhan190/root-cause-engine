package com.rootcause.server.statuspage;

import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.incidents.IncidentService;
import com.rootcause.server.web.ApiError;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Public status pages.
 *
 * Management (requires login):
 *   GET /api/status-pages              -> every project's page setting
 *   PUT /api/status-pages/{project}    {enabled} -> switch a project's page on/off
 *   POST /api/status-pages/{project}/new-link -> a fresh random link; the old one stops working
 *
 * Public (no login; permitted in SecurityConfig):
 *   GET /api/public/status/{slug}      -> the page's data, or 404 if it doesn't exist or is off
 *
 * The public data deliberately contains only what is safe to share: the
 * project's name, each part's kind and status, its 30-day uptime, and when
 * incidents started and ended. Never addresses, hosts, keys or descriptions.
 */
@RestController
public class StatusPageController {

    private static final String ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
    private static final int RECENT_DAYS = 30;
    private static final int MAX_INCIDENTS = 20;
    /** Random characters after the project name: 36^10, about 3.6 million billion links per name. */
    static final int SUFFIX_LENGTH = 10;
    private static final SecureRandom RANDOM = new SecureRandom();

    private static final Map<String, String> ROLE_LABEL = Map.of(
            "frontend", "Website", "app", "App", "backend", "Backend", "server", "Server", "database", "Database");

    public record PageSetting(String project, String slug, boolean enabled) {
    }

    public record EnabledRequest(boolean enabled) {
    }

    public record PublicPart(String name, String status, double uptimePct30d, String lastCheckedAt) {
    }

    public record PublicIncident(String title, String status, String startedAt, String resolvedAt) {
    }

    public record PublicStatus(String project, String overall, List<PublicPart> parts,
                               List<PublicIncident> incidents, String updatedAt) {
    }

    private final StatusPageRepository pages;
    private final ServiceRepository services;
    private final IncidentRepository incidents;

    public StatusPageController(StatusPageRepository pages, ServiceRepository services, IncidentRepository incidents) {
        this.pages = pages;
        this.services = services;
        this.incidents = incidents;
    }

    // ---- management (login required) ----

    @GetMapping("/api/status-pages")
    public List<PageSetting> all() {
        // Only the signed-in account's own pages.
        String owner = com.rootcause.server.security.Tenancy.currentOwner();
        return pages.findAll().stream()
                .filter(p -> owner != null && owner.equals(p.getOwner()))
                .map(p -> new PageSetting(p.getProject(), p.getSlug(), p.isEnabled()))
                .toList();
    }

    @PutMapping("/api/status-pages/{project}")
    @Transactional
    public ResponseEntity<?> setEnabled(@PathVariable String project, @RequestBody EnabledRequest request) {
        if (services.findOwnedProject(project).isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(new ApiError("project_not_found", "That project doesn't exist."));
        }
        String owner = com.rootcause.server.security.Tenancy.currentOwner();
        StatusPageEntity page = pages.findByOwnerAndProject(owner, project)
                .orElseGet(() -> new StatusPageEntity(owner, project, newSlug(project), request.enabled()));
        page.setEnabled(request.enabled());
        pages.save(page);
        return ResponseEntity.ok(new PageSetting(page.getProject(), page.getSlug(), page.isEnabled()));
    }

    /**
     * Gives the project's status page a new random link, for when the old one
     * was shared too widely. The old link stops working at once.
     */
    @PostMapping("/api/status-pages/{project}/new-link")
    @Transactional
    public ResponseEntity<?> newLink(@PathVariable String project) {
        String owner = com.rootcause.server.security.Tenancy.currentOwner();
        Optional<StatusPageEntity> found = pages.findByOwnerAndProject(owner, project);
        if (found.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(new ApiError("status_page_not_found", "That project has no status page yet."));
        }
        StatusPageEntity page = found.get();
        page.setSlug(newSlug(project));
        pages.save(page);
        return ResponseEntity.ok(new PageSetting(page.getProject(), page.getSlug(), page.isEnabled()));
    }

    // ---- public (no login) ----

    @GetMapping("/api/public/status/{slug}")
    public ResponseEntity<?> publicStatus(@PathVariable String slug) {
        Optional<StatusPageEntity> found = pages.findBySlug(slug);
        // The same answer whether the page doesn't exist or is switched off.
        if (found.isEmpty() || !found.get().isEnabled()) {
            return ResponseEntity.notFound().build();
        }
        String project = found.get().getProject();
        List<ServiceEntity> parts = found.get().getOwner() == null
                ? List.of()
                : services.findByOwnerAndProject(found.get().getOwner(), project);
        if (parts.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        List<PublicPart> publicParts = parts.stream()
                .sorted(Comparator.comparingInt(s -> orderOf(s.getRole())))
                .map(s -> {
                    boolean connected = s.isMonitored() || s.isPushEnabled();
                    return new PublicPart(
                            s.getRole() != null ? ROLE_LABEL.getOrDefault(s.getRole(), s.getName()) : s.getName(),
                            connected ? s.getStatus() : "unknown",
                            connected ? s.getUptimePct30d() : 0,
                            connected ? s.getLastCheckedAt() : null);
                })
                .toList();

        Instant since = Instant.now().minus(RECENT_DAYS, ChronoUnit.DAYS);
        List<PublicIncident> recent = parts.stream()
                .flatMap(s -> incidents.findByServiceIdOrderByDisplayOrder(s.getId()).stream())
                .filter(i -> IncidentService.AUTO.equals(i.getSource()))
                .filter(i -> isRecent(i, since))
                .sorted(Comparator.comparing(IncidentEntity::getStartedAtIso).reversed())
                .limit(MAX_INCIDENTS)
                .map(i -> new PublicIncident(i.getTitle(),
                        i.getResolvedAt() == null ? "Ongoing" : "Resolved", i.getStartedAtIso(), i.getResolvedAt()))
                .toList();

        String overall = StatusRules.overall(publicParts.stream().map(PublicPart::status).toList());
        return ResponseEntity.ok(new PublicStatus(project, overall, publicParts, recent, Instant.now().toString()));
    }

    // ---- helpers ----

    private static boolean isRecent(IncidentEntity i, Instant since) {
        try {
            return Instant.parse(i.getStartedAtIso()).isAfter(since);
        } catch (Exception e) {
            return false;
        }
    }

    private static int orderOf(String role) {
        if (role == null) {
            return 9;
        }
        return switch (role) {
            case "frontend", "app" -> 0;
            case "backend" -> 1;
            case "database" -> 2;
            case "server" -> 3;
            default -> 8;
        };
    }

    /** A readable, hard-to-guess link part: "my-shop-a1b2c3d4e5". */
    private String newSlug(String project) {
        String base = StatusRules.slugify(project);
        String slug;
        do {
            StringBuilder suffix = new StringBuilder();
            for (int i = 0; i < SUFFIX_LENGTH; i++) {
                suffix.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
            }
            slug = base + "-" + suffix;
        } while (pages.existsBySlug(slug));
        return slug;
    }
}
