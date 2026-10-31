package com.rootcause.server.admin;

import com.rootcause.server.alerts.AlertChannelRepository;
import com.rootcause.server.alerts.AlertLogEntity;
import com.rootcause.server.alerts.AlertLogRepository;
import com.rootcause.server.auth.AuthService;
import com.rootcause.server.auth.TwoStepService;
import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.incidents.IncidentService;
import com.rootcause.server.payments.PaymentEntity;
import com.rootcause.server.payments.PaymentRepository;
import com.rootcause.server.pricing.PlanService;
import com.rootcause.server.security.Tenancy;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import com.rootcause.server.web.ApiError;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.lang.management.ManagementFactory;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The business and health view of the admin console (administrators only,
 * enforced for all of /api/admin in SecurityConfig):
 *
 *   GET  /api/admin/insights                        growth, plans, revenue, system health, open incidents
 *   GET  /api/admin/users/details                   every account with plan, usage and security status
 *   GET  /api/admin/payments                        every payment
 *   POST /api/admin/users/{id}/sign-out-everywhere  end all of a user's sessions (support)
 *   POST /api/admin/users/{id}/two-step-off         switch off two-step login for a locked-out user (support)
 *
 * Read-only apart from the two support actions, which are written to the audit log.
 */
@RestController
@RequestMapping("/api/admin")
public class AdminInsightsController {

    public record DayCount(String day, long count) {
    }

    public record OpenIncident(String id, String title, String serviceName, String owner, String startedAt) {
    }

    public record Insights(
            long users, long signups7d, long signups30d, List<DayCount> signupsByDay,
            Map<String, Long> plans, long twoStepUsers,
            long revenueThisMonthPaise, long revenueTotalPaise, long paidPayments,
            long services, long connectedServices, long openIncidents, long alertChannels, long alertsSent24h,
            long heapUsedMb, long heapMaxMb, Long databaseMb, int threads,
            List<OpenIncident> openIncidentList
    ) {
    }

    public record UserDetail(String id, String name, String email, String company, String role, String plan,
                             int services, boolean twoStep, String lastLoginAt, String createdAt) {
    }

    public record PaymentRow(String id, String email, String plan, long amountPaise, String currency, String status,
                             String createdAt, String paidAt) {
    }

    private static final int CHART_DAYS = 14;

    private final UserRepository users;
    private final ServiceRepository services;
    private final IncidentRepository incidents;
    private final PaymentRepository payments;
    private final AlertChannelRepository channels;
    private final AlertLogRepository alertLog;
    private final PlanService plans;
    private final AuthService auth;
    private final TwoStepService twoStep;
    private final AuditService audit;
    private final JdbcTemplate jdbc;
    private final String mainAdminEmail;

    public AdminInsightsController(UserRepository users, ServiceRepository services, IncidentRepository incidents,
                                   PaymentRepository payments, AlertChannelRepository channels,
                                   AlertLogRepository alertLog, PlanService plans, AuthService auth,
                                   TwoStepService twoStep, AuditService audit, JdbcTemplate jdbc,
                                   @Value("${app.admin-email}") String adminEmail) {
        this.mainAdminEmail = adminEmail.trim().toLowerCase(java.util.Locale.ROOT);
        this.users = users;
        this.services = services;
        this.incidents = incidents;
        this.payments = payments;
        this.channels = channels;
        this.alertLog = alertLog;
        this.plans = plans;
        this.auth = auth;
        this.twoStep = twoStep;
        this.audit = audit;
        this.jdbc = jdbc;
    }

    @GetMapping("/insights")
    public Insights insights() {
        Instant now = Instant.now();
        ZoneId zone = ZoneId.systemDefault();
        List<User> all = users.findAll();

        // Sign-ups per day for the chart (oldest first, days with none included).
        LocalDate today = LocalDate.now(zone);
        Map<LocalDate, Long> perDay = new LinkedHashMap<>();
        for (int i = CHART_DAYS - 1; i >= 0; i--) {
            perDay.put(today.minusDays(i), 0L);
        }
        for (User u : all) {
            LocalDate d = u.getCreatedAt().atZone(zone).toLocalDate();
            perDay.computeIfPresent(d, (k, v) -> v + 1);
        }
        List<DayCount> chart = perDay.entrySet().stream().map(e -> new DayCount(e.getKey().toString(), e.getValue())).toList();

        Map<String, Long> planMix = new LinkedHashMap<>();
        planMix.put("free", 0L);
        planMix.put("trial", 0L);
        planMix.put("pro", 0L);
        planMix.put("enterprise", 0L);
        for (User u : all) {
            planMix.merge(plans.limitsFor(u.getEmail()).planId(), 1L, Long::sum);
        }

        List<PaymentEntity> paid = payments.findAll().stream()
                .filter(p -> PaymentEntity.PAID.equals(p.getStatus()) && p.getPaidAt() != null).toList();
        Instant monthStart = today.withDayOfMonth(1).atStartOfDay(zone).toInstant();

        List<ServiceEntity> allServices = services.findAll();
        Map<String, String> ownerOf = new HashMap<>();
        allServices.forEach(s -> ownerOf.put(s.getId(), s.getOwner()));
        List<IncidentEntity> open = incidents.findBySourceAndResolvedAtIsNull(IncidentService.AUTO);

        Runtime rt = Runtime.getRuntime();
        Long dbMb;
        try {
            Long bytes = jdbc.queryForObject("select pg_database_size(current_database())", Long.class);
            dbMb = bytes == null ? null : bytes / (1024 * 1024);
        } catch (RuntimeException e) {
            dbMb = null;
        }

        return new Insights(
                all.size(),
                all.stream().filter(u -> u.getCreatedAt().isAfter(now.minus(7, ChronoUnit.DAYS))).count(),
                all.stream().filter(u -> u.getCreatedAt().isAfter(now.minus(30, ChronoUnit.DAYS))).count(),
                chart, planMix,
                all.stream().filter(User::isTotpEnabled).count(),
                paid.stream().filter(p -> p.getPaidAt().isAfter(monthStart)).mapToLong(PaymentEntity::getAmountPaise).sum(),
                paid.stream().mapToLong(PaymentEntity::getAmountPaise).sum(),
                paid.size(),
                allServices.size(),
                allServices.stream().filter(s -> s.isMonitored() || s.isPushEnabled()).count(),
                open.size(),
                channels.count(),
                alertLog.countByStatusAndCreatedAtAfter(AlertLogEntity.SENT, now.minus(24, ChronoUnit.HOURS)),
                (rt.totalMemory() - rt.freeMemory()) / (1024 * 1024),
                rt.maxMemory() / (1024 * 1024),
                dbMb,
                ManagementFactory.getThreadMXBean().getThreadCount(),
                open.stream()
                        .sorted((a, b) -> b.getStartedAtIso().compareTo(a.getStartedAtIso()))
                        .limit(8)
                        .map(i -> new OpenIncident(i.getId(), i.getTitle(), i.getServiceName(),
                                ownerOf.get(i.getServiceId()), i.getStartedAtIso()))
                        .toList());
    }

    @GetMapping("/users/details")
    public List<UserDetail> userDetails() {
        Map<String, Integer> serviceCount = new HashMap<>();
        for (ServiceEntity s : services.findAll()) {
            if (s.getOwner() != null) {
                serviceCount.merge(s.getOwner(), 1, Integer::sum);
            }
        }
        return users.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream()
                .map(u -> new UserDetail(u.getId().toString(), u.getName(), u.getEmail(), u.getCompany(),
                        u.getRole().name().toLowerCase(java.util.Locale.ROOT),
                        plans.limitsFor(u.getEmail()).planId(),
                        serviceCount.getOrDefault(Tenancy.normalize(u.getEmail()), 0),
                        u.isTotpEnabled(),
                        u.getLastLoginAt() == null ? null : u.getLastLoginAt().toString(),
                        u.getCreatedAt().toString()))
                .toList();
    }

    @GetMapping("/payments")
    public List<PaymentRow> paymentList() {
        Map<UUID, String> emails = new HashMap<>();
        users.findAll().forEach(u -> emails.put(u.getId(), u.getEmail()));
        List<PaymentRow> rows = new ArrayList<>();
        for (PaymentEntity p : payments.findAll(Sort.by(Sort.Direction.DESC, "createdAt"))) {
            rows.add(new PaymentRow(p.getId().toString(), emails.getOrDefault(p.getUserId(), "(deleted account)"),
                    p.getPlanId(), p.getAmountPaise(), p.getCurrency(), p.getStatus(), p.getCreatedAt().toString(),
                    p.getPaidAt() == null ? null : p.getPaidAt().toString()));
        }
        return rows;
    }

    /** Support: end every session of an account (for example after a suspected break-in). */
    @PostMapping("/users/{id}/sign-out-everywhere")
    public ResponseEntity<?> signOutEverywhere(@AuthenticationPrincipal User actor, @PathVariable UUID id) {
        return users.findById(id).map(target -> {
            auth.signOutEverywhere(target);
            audit.record(actor == null ? "unknown" : actor.getEmail(), "USER_SIGNED_OUT", target.getEmail(),
                    "All sessions ended");
            return ResponseEntity.noContent().build();
        }).orElse(ResponseEntity.notFound().build());
    }

    /**
     * Support: switch off two-step login for someone who lost both their phone and recovery codes.
     * Not for yourself (Settings asks for your password and a code) and not for the main admin.
     */
    @PostMapping("/users/{id}/two-step-off")
    public ResponseEntity<?> twoStepOff(@AuthenticationPrincipal User actor, @PathVariable UUID id) {
        return users.findById(id).<ResponseEntity<?>>map(target -> {
            if (actor != null && actor.getId().equals(target.getId())) {
                return ResponseEntity.badRequest().body(new ApiError("admin_error",
                        "Switch off your own two-step login in Settings."));
            }
            if (target.getEmail().equalsIgnoreCase(mainAdminEmail)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(new ApiError("admin_error",
                        "The main admin's two-step login can only be changed by the main admin, in Settings."));
            }
            twoStep.adminReset(target);
            auth.signOutEverywhere(target);
            audit.record(actor == null ? "unknown" : actor.getEmail(), "TWO_STEP_RESET", target.getEmail(),
                    "Two-step login switched off by an admin");
            return ResponseEntity.noContent().build();
        }).orElse(ResponseEntity.notFound().build());
    }

}
