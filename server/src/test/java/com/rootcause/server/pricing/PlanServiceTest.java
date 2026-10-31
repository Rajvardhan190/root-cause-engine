package com.rootcause.server.pricing;

import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.payments.PaymentEntity;
import com.rootcause.server.payments.PaymentRepository;
import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PlanServiceTest {

    private static final String EMAIL = "client@example.com";
    /** A moment after the 7-day trial of an account created "now". */
    private static final Duration AFTER_TRIAL = Duration.ofDays(8);

    private UserRepository users;
    private PaymentRepository payments;
    private ServiceRepository services;
    private User client;
    private final List<ServiceEntity> owned = new ArrayList<>();

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        payments = mock(PaymentRepository.class);
        services = mock(ServiceRepository.class);
        client = new User("Client", EMAIL, "Co", "hash", Role.USER); // created "now"
        when(users.findByEmail(anyString())).thenReturn(Optional.empty());
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(client));
        when(payments.findByUserIdAndStatusOrderByPaidAtAsc(any(), eq(PaymentEntity.PAID))).thenReturn(List.of());
        when(services.findByOwnerOrderByDisplayOrderAsc(EMAIL)).thenReturn(owned);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(client, null, Collections.emptyList()));
    }

    private PlanService at(Instant now, String complimentary) {
        return new PlanService(users, payments, services, complimentary, Clock.fixed(now, ZoneId.of("UTC")));
    }

    private void ownServices(int n) {
        owned.clear();
        for (int i = 0; i < n; i++) {
            owned.add(com.rootcause.server.catalog.ServiceFactory.newBlank(services, "machine " + i));
        }
    }

    private PaymentEntity paid(String id) {
        PaymentEntity p = new PaymentEntity(client.getId(), "pro", "order_" + id, 49900, "INR");
        p.markPaid("pay_" + id); // paid "now"
        return p;
    }

    @Test
    void aNewAccountGetsTheWholeProductForSevenDays() {
        ownServices(20);
        PlanService plans = at(Instant.now(), "");
        assertEquals("trial", plans.limitsFor(EMAIL).planId());
        assertTrue(plans.hasFullAccess(EMAIL));
        assertDoesNotThrow(() -> plans.requireRoomForServices(10));
        assertDoesNotThrow(() -> plans.requireFullAccess("Logs"));
        PlanService.Usage usage = plans.usageFor(EMAIL);
        assertNotNull(usage.trialEndsAt());
        assertTrue(Instant.parse(usage.trialEndsAt()).isAfter(Instant.now().plus(Duration.ofDays(6))));
        assertNull(usage.paidUntil());
    }

    @Test
    void afterTheTrialTheFreePlanIsThreeWebsiteChecksAndNothingElse() {
        PlanService plans = at(Instant.now().plus(AFTER_TRIAL), "");
        assertEquals("free", plans.limitsFor(EMAIL).planId());
        assertFalse(plans.hasFullAccess(EMAIL));
        assertNull(plans.usageFor(EMAIL).trialEndsAt());

        PlanService.PlanLimitException locked = assertThrows(PlanService.PlanLimitException.class,
                () -> plans.requireFullAccess("Logs"));
        assertTrue(locked.getMessage().contains("Pro feature"), locked.getMessage());

        ownServices(2);
        assertDoesNotThrow(() -> plans.requireRoomForServices(1));
        PlanService.PlanLimitException full = assertThrows(PlanService.PlanLimitException.class,
                () -> plans.requireRoomForServices(2), "a 2-part project would make 4");
        assertTrue(full.getMessage().contains("up to 3"), full.getMessage());
        ownServices(3);
        assertThrows(PlanService.PlanLimitException.class, () -> plans.requireRoomForServices(1));
        assertTrue(plans.incidentHistoryStart().isAfter(Instant.now().plus(AFTER_TRIAL).minus(Duration.ofDays(8))));
    }

    @Test
    void aProPaymentLastsAMonthThenTheAccountIsBackOnFree() {
        when(payments.findByUserIdAndStatusOrderByPaidAtAsc(any(), eq(PaymentEntity.PAID))).thenReturn(List.of(paid("1")));
        ownServices(40);
        PlanService afterTrial = at(Instant.now().plus(AFTER_TRIAL), "");
        assertEquals("pro", afterTrial.limitsFor(EMAIL).planId());
        assertDoesNotThrow(() -> afterTrial.requireRoomForServices(10));
        assertNotNull(afterTrial.usageFor(EMAIL).paidUntil());

        PlanService later = at(Instant.now().plus(PlanService.PAID_PERIOD).plusSeconds(60), "");
        assertEquals("free", later.limitsFor(EMAIL).planId());
        assertThrows(PlanService.PlanLimitException.class, () -> later.requireRoomForServices(1));
        assertNull(later.usageFor(EMAIL).paidUntil());
        assertEquals(40, later.usageFor(EMAIL).usedServices(), "nothing is deleted when a plan ends");
    }

    @Test
    void renewingEarlyAddsTheNewMonthOnTopOfTheDaysLeft() {
        when(payments.findByUserIdAndStatusOrderByPaidAtAsc(any(), eq(PaymentEntity.PAID)))
                .thenReturn(List.of(paid("1"), paid("2")));
        PlanService fortyDaysLater = at(Instant.now().plus(Duration.ofDays(40)), "");
        assertEquals("pro", fortyDaysLater.limitsFor(EMAIL).planId(), "two payments cover 62 days");
        assertTrue(Instant.parse(fortyDaysLater.usageFor(EMAIL).paidUntil())
                .isAfter(Instant.now().plus(Duration.ofDays(61))));
        assertEquals("free", at(Instant.now().plus(Duration.ofDays(63)), "").limitsFor(EMAIL).planId());
    }

    @Test
    void complimentaryAccountsAndAdminsAreNotLimited() {
        ownServices(50);
        PlanService plans = at(Instant.now().plus(AFTER_TRIAL), "Someone@Else.com, CLIENT@example.com");
        assertEquals("pro", plans.limitsFor(EMAIL).planId());
        assertTrue(plans.usageFor(EMAIL).complimentary());
        assertDoesNotThrow(() -> plans.requireRoomForServices(5));
        assertDoesNotThrow(() -> plans.requireFullAccess("Traces"));

        User admin = new User("Admin", "boss@example.com", "Co", "hash", Role.ADMIN);
        when(users.findByEmail("boss@example.com")).thenReturn(Optional.of(admin));
        assertEquals("enterprise", at(Instant.now().plus(AFTER_TRIAL), "").limitsFor("boss@example.com").planId());
        assertNull(at(Instant.now(), "").limitsFor("boss@example.com").incidentHistoryDays());
    }
}
