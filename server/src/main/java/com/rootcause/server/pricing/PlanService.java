package com.rootcause.server.pricing;

import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.payments.PaymentEntity;
import com.rootcause.server.payments.PaymentRepository;
import com.rootcause.server.security.Tenancy;
import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Which plan an account is on, and what it allows.
 *
 *  - Pro trial: every new account gets the full product for 7 days after
 *    signing up, without paying or giving card details.
 *  - Free (after the trial, for as long as they like): website and API checks
 *    only, up to 3 of them, with alerts and 7 days of incident history. The
 *    rest of the dashboard (connected apps and computers, logs, metrics,
 *    traces, dependencies, root cause) is locked until they upgrade.
 *  - Pro: everything, unlimited services, 90 days of history. A payment
 *    covers one month (31 days); after that the account is back on Free
 *    until it pays again.
 *  - Enterprise (and administrators): no limits.
 *
 * Nothing is deleted when a trial or a paid month ends: data from Pro
 * features is only hidden, and comes back after an upgrade.
 *
 * Accounts listed in COMPLIMENTARY_PLAN_EMAILS get Pro without paying (for
 * the owner's own account, friends testing it, and so on).
 */
@Service
public class PlanService {

    public static final Duration PAID_PERIOD = Duration.ofDays(31);
    public static final Duration TRIAL_PERIOD = Duration.ofDays(7);
    /** The read-only demo company shows everything, so it is always Pro. */
    private static final String DEMO_EMAIL = com.rootcause.server.demo.DemoWorkspace.EMAIL;

    /**
     * What a plan allows. A null number means "no limit". {@code fullAccess}
     * is the whole dashboard; without it only website/API checks work.
     */
    public record Limits(String planId, String planName, Integer maxServices, Integer incidentHistoryDays,
                         boolean fullAccess) {
    }

    /** The plan and how much of it an account uses (shown in the dashboard and on the account page). */
    public record Usage(String planId, String planName, Integer maxServices, int usedServices,
                        Integer incidentHistoryDays, String paidUntil, boolean complimentary,
                        boolean fullAccess, String trialEndsAt) {
    }

    /** Doing this would go over the plan; the message says what to do. */
    public static class PlanLimitException extends RuntimeException {
        public PlanLimitException(String message) {
            super(message);
        }
    }

    static final Limits FREE = new Limits("free", "Free", 3, 7, false);
    static final Limits TRIAL = new Limits("trial", "Pro trial", null, 90, true);
    static final Limits PRO = new Limits("pro", "Pro", null, 90, true);
    static final Limits ENTERPRISE = new Limits("enterprise", "Enterprise", null, null, true);

    private final UserRepository users;
    private final PaymentRepository payments;
    private final ServiceRepository services;
    private final Set<String> complimentary;
    private final Clock clock;

    @org.springframework.beans.factory.annotation.Autowired
    public PlanService(UserRepository users, PaymentRepository payments, ServiceRepository services,
                       @Value("${app.complimentary-plan-emails:}") String complimentaryEmails) {
        this(users, payments, services, complimentaryEmails, Clock.systemUTC());
    }

    PlanService(UserRepository users, PaymentRepository payments, ServiceRepository services,
                String complimentaryEmails, Clock clock) {
        this.users = users;
        this.payments = payments;
        this.services = services;
        this.complimentary = Arrays.stream(complimentaryEmails.split(","))
                .map(Tenancy::normalize)
                .filter(e -> e != null && !e.isBlank())
                .collect(Collectors.toSet());
        this.clock = clock;
    }

    /** The limits of the account with this (owner) email. Unknown accounts get Free. */
    public Limits limitsFor(String ownerEmail) {
        String email = Tenancy.normalize(ownerEmail);
        if (email == null) {
            return FREE;
        }
        Optional<User> user = users.findByEmail(email);
        if (user.isPresent() && user.get().getRole() == Role.ADMIN) {
            return ENTERPRISE;
        }
        // Complimentary Pro only for an account that proved the email is really theirs.
        if ((complimentary.contains(email) && user.map(User::isEmailVerified).orElse(false))
                || DEMO_EMAIL.equals(email)) {
            return PRO;
        }
        if (user.isEmpty()) {
            return FREE;
        }
        Optional<Paid> paid = activePayment(user.get());
        if (paid.isPresent()) {
            return limitsOf(paid.get().planId());
        }
        return trialEnd(user.get()).isAfter(clock.instant()) ? TRIAL : FREE;
    }

    /** True when this account may use the whole dashboard (trial, Pro, Enterprise, admins). */
    public boolean hasFullAccess(String ownerEmail) {
        return limitsFor(ownerEmail).fullAccess();
    }

    public Usage usageFor(String ownerEmail) {
        Limits limits = limitsFor(ownerEmail);
        String email = Tenancy.normalize(ownerEmail);
        int used = email == null ? 0 : countOwn(email);
        Optional<User> user = users.findByEmail(email == null ? "" : email);
        String paidUntil = user
                .flatMap(this::activePayment)
                .map(p -> p.until().toString())
                .orElse(null);
        String trialEndsAt = TRIAL.equals(limits) ? user.map(u -> trialEnd(u).toString()).orElse(null) : null;
        return new Usage(limits.planId(), limits.planName(), limits.maxServices(), used, limits.incidentHistoryDays(),
                paidUntil, email != null && (complimentary.contains(email) || DEMO_EMAIL.equals(email)),
                limits.fullAccess(), trialEndsAt);
    }

    /**
     * A safety cap even for "unlimited" trial and Pro accounts, so free trials can't be used to make
     * this server check thousands of addresses (Enterprise and admins are not capped).
     */
    public static final int MAX_SERVICES_ANY_ACCOUNT = 100;

    /** Refuses adding {@code adding} services when the signed-in account's plan doesn't allow that many. */
    public void requireRoomForServices(int adding) {
        String owner = Tenancy.currentOwner();
        Limits limits = limitsFor(owner);
        if (owner == null || ENTERPRISE.equals(limits)) {
            return;
        }
        int used = countOwn(owner);
        if (limits.maxServices() == null) {
            if (used + adding > MAX_SERVICES_ANY_ACCOUNT) {
                throw new PlanLimitException("An account can have up to " + MAX_SERVICES_ANY_ACCOUNT
                        + " services. Contact us about Enterprise if you need more.");
            }
            return;
        }
        if (used + adding > limits.maxServices()) {
            throw new PlanLimitException("The " + limits.planName() + " plan includes up to " + limits.maxServices()
                    + " website or API checks, and you have " + used
                    + (adding > 1 ? " (this would add " + adding + ")" : "")
                    + ". Upgrade to Pro for unlimited services, or remove one you no longer need.");
        }
    }

    /**
     * Refuses a Pro feature (connected apps and computers, logs, metrics,
     * traces) for a signed-in account on the Free plan.
     */
    public void requireFullAccess(String feature) {
        Limits limits = limitsFor(Tenancy.currentOwner());
        if (!limits.fullAccess()) {
            throw new PlanLimitException(feature + " is a Pro feature. The Free plan includes website and API "
                    + "checks; upgrade to Pro in the dashboard to unlock it.");
        }
    }

    /** How far back the signed-in account may see incidents; null = everything. */
    public Instant incidentHistoryStart() {
        Integer days = limitsFor(Tenancy.currentOwner()).incidentHistoryDays();
        return days == null ? null : clock.instant().minus(Duration.ofDays(days));
    }

    /** The account's own services; the sample data (Acme Shop) doesn't count against the plan. */
    private int countOwn(String owner) {
        return (int) services.findByOwnerOrderByDisplayOrderAsc(owner).stream().filter(s -> !s.isSample()).count();
    }

    private Instant trialEnd(User user) {
        Instant created = user.getCreatedAt() == null ? clock.instant() : user.getCreatedAt();
        return created.plus(TRIAL_PERIOD);
    }

    /** The paid plan and the moment it runs out. */
    private record Paid(String planId, Instant until) {
    }

    /**
     * The paid plan that is running now, if any. Each payment adds one month;
     * paying again before the month is over adds it on top of the days left,
     * so renewing early never loses time.
     */
    private Optional<Paid> activePayment(User user) {
        Instant until = null;
        String planId = null;
        for (PaymentEntity p : payments.findByUserIdAndStatusOrderByPaidAtAsc(user.getId(), PaymentEntity.PAID)) {
            if (p.getPaidAt() == null) {
                continue;
            }
            Instant start = until != null && until.isAfter(p.getPaidAt()) ? until : p.getPaidAt();
            until = start.plus(PAID_PERIOD);
            planId = p.getPlanId();
        }
        return until != null && until.isAfter(clock.instant()) ? Optional.of(new Paid(planId, until)) : Optional.empty();
    }

    static Limits limitsOf(String planId) {
        return switch (planId == null ? "" : planId) {
            case "pro" -> PRO;
            case "enterprise" -> ENTERPRISE;
            default -> FREE;
        };
    }
}
