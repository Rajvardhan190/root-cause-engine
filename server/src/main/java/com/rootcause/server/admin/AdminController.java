package com.rootcause.server.admin;

import com.rootcause.server.auth.AuthService;
import com.rootcause.server.catalog.CheckResultRepository;
import com.rootcause.server.catalog.MonitorScheduler;
import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceLinkRepository;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.incidents.IncidentService;
import com.rootcause.server.signals.SignalRepository;
import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import com.rootcause.server.web.ApiError;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.lang.management.ManagementFactory;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

/**
 * The admin console API. Every route under /api/admin is restricted to the
 * ADMIN role on the server (see SecurityConfig), not just hidden in the page.
 * Every change an admin makes is written to the audit log.
 *
 *   GET    /api/admin/stats                    platform numbers + system info
 *   GET    /api/admin/users                    all accounts
 *   PUT    /api/admin/users/{id}/role          promote / demote
 *   DELETE /api/admin/users/{id}               delete an account
 *   POST   /api/admin/users/{id}/reset-code    one-time password reset code
 *   GET    /api/admin/projects                 every project and its parts
 *   DELETE /api/admin/projects?name=           delete a whole project
 *   POST   /api/admin/maintenance/prune        delete check history older than 30 days
 *   POST   /api/admin/maintenance/check-all    run every monitor check now
 *   GET    /api/admin/audit?limit=             recent admin actions
 */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private static final int HISTORY_DAYS = 30;
    private static final int MAX_AUDIT = 200;

    // ---- response shapes ----

    public record AdminStats(
            long users, long admins,
            long services, long connectedServices, long notConnectedServices,
            long projects, long serviceLinks,
            long openIncidents, long autoIncidents,
            long checksStored, long signals,
            String startedAt, long uptimeSeconds, String javaVersion, boolean databaseOk
    ) {
    }

    public record UserRow(String id, String name, String email, String company, String role,
                          String createdAt, boolean mainAdmin, boolean you) {
    }

    public record RoleRequest(@NotBlank String role) {
    }

    public record ResetCode(String email, String code, int validMinutes) {
    }

    public record ProjectPart(String id, String name, String role, String status, boolean connected) {
    }

    /** @param owner the account the project belongs to (two accounts may use the same project name) */
    public record ProjectRow(String name, String owner, List<ProjectPart> parts, String status) {
    }

    public record AuditRow(String actor, String action, String target, String detail, String at) {
    }

    // ---- dependencies ----

    private final UserRepository users;
    private final AuthService authService;
    private final ServiceRepository services;
    private final ServiceLinkRepository serviceLinks;
    private final CheckResultRepository checks;
    private final IncidentRepository incidentRepository;
    private final IncidentService incidents;
    private final SignalRepository signals;
    private final AuditLogRepository auditLog;
    private final AuditService audit;
    private final MonitorScheduler scheduler;
    private final String mainAdminEmail;
    private final com.rootcause.server.alerts.AlertChannelRepository alertChannels;
    private final com.rootcause.server.cleanup.ServiceDataCleaner dataCleaner;
    private final com.rootcause.server.cleanup.AccountDeletion accountDeletion;

    public AdminController(UserRepository users, AuthService authService, ServiceRepository services,
                           ServiceLinkRepository serviceLinks, CheckResultRepository checks,
                           IncidentRepository incidentRepository, IncidentService incidents,
                           SignalRepository signals, AuditLogRepository auditLog, AuditService audit,
                           MonitorScheduler scheduler, @Value("${app.admin-email}") String adminEmail,
                           com.rootcause.server.alerts.AlertChannelRepository alertChannels,
                           com.rootcause.server.cleanup.ServiceDataCleaner dataCleaner,
                           com.rootcause.server.cleanup.AccountDeletion accountDeletion) {
        this.accountDeletion = accountDeletion;
        this.dataCleaner = dataCleaner;
        this.alertChannels = alertChannels;
        this.users = users;
        this.authService = authService;
        this.services = services;
        this.serviceLinks = serviceLinks;
        this.checks = checks;
        this.incidentRepository = incidentRepository;
        this.incidents = incidents;
        this.signals = signals;
        this.auditLog = auditLog;
        this.audit = audit;
        this.scheduler = scheduler;
        this.mainAdminEmail = adminEmail.trim().toLowerCase(Locale.ROOT);
    }

    // ------------------------------------------------------------------
    // Stats
    // ------------------------------------------------------------------

    @GetMapping("/stats")
    public AdminStats stats() {
        boolean dbOk;
        long userCount = 0;
        long adminCount = 0;
        try {
            userCount = users.count();
            adminCount = users.countByRole(Role.ADMIN);
            dbOk = true;
        } catch (Exception e) {
            dbOk = false;
        }

        List<ServiceEntity> all = services.findAll();
        long connected = all.stream().filter(s -> s.isMonitored() || s.isPushEnabled()).count();
        long projectCount = all.stream().map(ServiceEntity::getProject).filter(p -> p != null && !p.isBlank())
                .distinct().count();

        long startMillis = ManagementFactory.getRuntimeMXBean().getStartTime();
        Instant started = Instant.ofEpochMilli(startMillis);

        return new AdminStats(
                userCount, adminCount,
                all.size(), connected, all.size() - connected,
                projectCount, serviceLinks.count(),
                incidentRepository.countBySourceAndResolvedAtIsNull(IncidentService.AUTO),
                incidentRepository.countBySource(IncidentService.AUTO),
                checks.count(), signals.count(),
                started.toString(), Duration.between(started, Instant.now()).getSeconds(),
                System.getProperty("java.version"), dbOk);
    }

    // ------------------------------------------------------------------
    // Users
    // ------------------------------------------------------------------

    @GetMapping("/users")
    public List<UserRow> users(@AuthenticationPrincipal User actor) {
        return users.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream()
                .map(u -> new UserRow(
                        u.getId().toString(), u.getName(), u.getEmail(), u.getCompany(),
                        u.getRole().name().toLowerCase(Locale.ROOT), u.getCreatedAt().toString(),
                        u.getEmail().equalsIgnoreCase(mainAdminEmail),
                        actor != null && u.getId().equals(actor.getId())))
                .toList();
    }

    @PutMapping("/users/{id}/role")
    @Transactional
    public ResponseEntity<?> changeRole(@AuthenticationPrincipal User actor, @PathVariable UUID id,
                                        @Valid @RequestBody RoleRequest request) {
        Optional<User> found = users.findById(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Role requested;
        try {
            requested = Role.valueOf(request.role().trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return problem(HttpStatus.BAD_REQUEST, "Role must be user or admin.");
        }

        User target = found.get();
        String why = AdminRules.roleChangeProblem(
                isSelf(actor, target), isMainAdmin(target), target.getRole(), requested,
                users.countByRole(Role.ADMIN));
        if (why != null) {
            return problem(HttpStatus.BAD_REQUEST, why);
        }

        Role before = target.getRole();
        target.setRole(requested);
        users.save(target);
        audit.record(actorEmail(actor), "USER_ROLE_CHANGED", target.getEmail(),
                before.name().toLowerCase(Locale.ROOT) + " -> " + requested.name().toLowerCase(Locale.ROOT));
        return ResponseEntity.ok(toRow(target, actor));
    }

    @DeleteMapping("/users/{id}")
    @Transactional
    public ResponseEntity<?> deleteUser(@AuthenticationPrincipal User actor, @PathVariable UUID id) {
        Optional<User> found = users.findById(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        User target = found.get();
        String why = AdminRules.deleteProblem(
                isSelf(actor, target), isMainAdmin(target), target.getRole(), users.countByRole(Role.ADMIN));
        if (why != null) {
            return problem(HttpStatus.BAD_REQUEST, why);
        }
        // The account's private workspace goes with it.
        int deleted = accountDeletion.delete(target);
        audit.record(actorEmail(actor), "USER_DELETED", target.getEmail(),
                "Account deleted with " + deleted + " services");
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/users/{id}/reset-code")
    public ResponseEntity<?> resetCode(@AuthenticationPrincipal User actor, @PathVariable UUID id) {
        Optional<User> found = users.findById(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        User target = found.get();
        // Otherwise any admin could take over the main admin account with a reset code.
        if (isMainAdmin(target) && !isSelf(actor, target)) {
            return problem(HttpStatus.FORBIDDEN, "Only the main admin can create a reset code for the main admin account.");
        }
        if (com.rootcause.server.demo.DemoWorkspace.EMAIL.equalsIgnoreCase(target.getEmail())) {
            return problem(HttpStatus.FORBIDDEN, "The demo account has no password; it is entered with \"Explore the live demo\".");
        }
        Optional<String> code = authService.createPasswordResetToken(target.getEmail());
        if (code.isEmpty()) {
            return problem(HttpStatus.NOT_FOUND, "That account no longer exists.");
        }
        audit.record(actorEmail(actor), "RESET_CODE_CREATED", target.getEmail(), "One-time reset code created");
        return ResponseEntity.ok(new ResetCode(target.getEmail(), code.get(), 30));
    }

    // ------------------------------------------------------------------
    // Projects
    // ------------------------------------------------------------------

    @GetMapping("/projects")
    public List<ProjectRow> projects() {
        // Grouped by account AND name: two accounts may both have a project called "google".
        Map<List<String>, List<ServiceEntity>> grouped = new LinkedHashMap<>();
        for (ServiceEntity s : services.findAllOrdered()) {
            if (s.getProject() != null && !s.getProject().isBlank()) {
                grouped.computeIfAbsent(java.util.Arrays.asList(s.getOwner(), s.getProject()), k -> new ArrayList<>()).add(s);
            }
        }

        List<ProjectRow> rows = new ArrayList<>();
        grouped.forEach((key, parts) -> {
            String name = key.get(1);
            List<ProjectPart> partRows = parts.stream().map(s -> {
                boolean connected = s.isMonitored() || s.isPushEnabled();
                return new ProjectPart(s.getId(), s.getName(), s.getRole(),
                        connected ? s.getStatus() : "unknown", connected);
            }).toList();
            rows.add(new ProjectRow(name, key.get(0), partRows, worstStatus(partRows)));
        });
        return rows;
    }

    @DeleteMapping("/projects")
    @Transactional
    public ResponseEntity<?> deleteProject(@AuthenticationPrincipal User actor, @RequestParam String name,
                                           @RequestParam(required = false) String owner) {
        // With an owner, only that account's project; without one (older admin pages), only if the name is unambiguous.
        List<ServiceEntity> parts = services.findAll().stream()
                .filter(s -> name.equals(s.getProject()) && !s.isBuiltin())
                .filter(s -> owner == null || owner.equalsIgnoreCase(String.valueOf(s.getOwner())))
                .toList();
        if (parts.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (owner == null && parts.stream().map(ServiceEntity::getOwner).distinct().count() > 1) {
            return problem(HttpStatus.BAD_REQUEST, "More than one account has a project with that name. Say whose.");
        }
        for (ServiceEntity s : parts) {
            services.delete(s);
            dataCleaner.deleteAllFor(s.getId());
        }
        audit.record(actorEmail(actor), "PROJECT_DELETED", name + (owner == null ? "" : " (" + owner + ")"),
                parts.size() + " parts deleted");
        return ResponseEntity.noContent().build();
    }

    // ------------------------------------------------------------------
    // Maintenance
    // ------------------------------------------------------------------

    @PostMapping("/maintenance/prune")
    public Map<String, Object> prune(@AuthenticationPrincipal User actor) {
        int deleted = checks.deleteOlderThan(Instant.now().minus(HISTORY_DAYS, ChronoUnit.DAYS));
        audit.record(actorEmail(actor), "HISTORY_PRUNED", "check history",
                deleted + " checks older than " + HISTORY_DAYS + " days deleted");
        return Map.of("deleted", deleted);
    }

    @PostMapping("/maintenance/check-all")
    public ResponseEntity<?> checkAll(@AuthenticationPrincipal User actor) {
        // Probes can take several seconds each, so run them in the background.
        CompletableFuture.runAsync(scheduler::checkAll);
        audit.record(actorEmail(actor), "CHECK_ALL_TRIGGERED", "all monitors", "Run every check now");
        return ResponseEntity.accepted().body(Map.of("started", true));
    }

    // ------------------------------------------------------------------
    // Audit log
    // ------------------------------------------------------------------

    @GetMapping("/audit")
    public List<AuditRow> audit(@RequestParam(defaultValue = "50") int limit) {
        int n = Math.max(1, Math.min(limit, MAX_AUDIT));
        return auditLog.findAllByOrderByCreatedAtDesc(PageRequest.of(0, n)).stream()
                .map(a -> new AuditRow(a.getActor(), a.getAction(), a.getTarget(), a.getDetail(),
                        a.getCreatedAt().toString()))
                .toList();
    }

    // ------------------------------------------------------------------

    private boolean isSelf(User actor, User target) {
        return actor != null && actor.getId().equals(target.getId());
    }

    private boolean isMainAdmin(User target) {
        return target.getEmail().equalsIgnoreCase(mainAdminEmail);
    }

    private static String actorEmail(User actor) {
        return actor == null ? "unknown" : actor.getEmail();
    }

    private UserRow toRow(User u, User actor) {
        return new UserRow(u.getId().toString(), u.getName(), u.getEmail(), u.getCompany(),
                u.getRole().name().toLowerCase(Locale.ROOT), u.getCreatedAt().toString(),
                isMainAdmin(u), isSelf(actor, u));
    }

    private static String worstStatus(List<ProjectPart> parts) {
        String worst = "unknown";
        for (ProjectPart p : parts) {
            if (!p.connected()) {
                continue;
            }
            switch (p.status()) {
                case "critical" -> {
                    return "critical";
                }
                case "warning" -> worst = "warning";
                case "healthy" -> {
                    if (worst.equals("unknown")) {
                        worst = "healthy";
                    }
                }
                default -> {
                }
            }
        }
        return worst;
    }

    private static ResponseEntity<ApiError> problem(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(new ApiError("admin_error", message));
    }
}
