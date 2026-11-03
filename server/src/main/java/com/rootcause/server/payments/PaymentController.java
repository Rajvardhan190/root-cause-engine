package com.rootcause.server.payments;

import com.rootcause.server.pricing.PlanEntity;
import com.rootcause.server.pricing.PlanRepository;
import com.rootcause.server.user.User;
import com.rootcause.server.web.ApiError;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

/**
 * Razorpay payment endpoints (all require login).
 *
 *   POST /api/payments/order   { planId }                       -> Razorpay order for Checkout
 *   POST /api/payments/verify  { orderId, paymentId, signature } -> verify + activate the plan
 *   GET  /api/payments/plan                                      -> { planId } the user's current plan
 *   GET  /api/payments/history                                   -> the user's own paid payments
 *
 * The amount always comes from the plans table on the server, never from the
 * browser, and a payment only counts after its signature verifies.
 */
@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private static final String CURRENCY = "INR";
    /** Orders a user may start per hour; a real customer needs one or two, a script would make thousands. */
    static final int MAX_ORDERS_PER_HOUR = 10;

    private final PlanRepository plans;
    private final PaymentRepository payments;
    private final RazorpayService razorpay;
    private final com.rootcause.server.pricing.PlanService planService;

    public PaymentController(PlanRepository plans, PaymentRepository payments, RazorpayService razorpay,
                             com.rootcause.server.pricing.PlanService planService) {
        this.planService = planService;
        this.plans = plans;
        this.payments = payments;
        this.razorpay = razorpay;
    }

    public record OrderRequest(@NotBlank String planId) {}

    public record VerifyRequest(@NotBlank String orderId, @NotBlank String paymentId, @NotBlank String signature) {}

    @PostMapping("/order")
    public ResponseEntity<?> createOrder(@AuthenticationPrincipal User user,
                                         @Valid @RequestBody OrderRequest request) {
        // Every order is a call to Razorpay and a row here, so a script can't create them endlessly.
        long recent = payments.countByUserIdAndCreatedAtAfter(user.getId(),
                java.time.Instant.now().minus(java.time.Duration.ofHours(1)));
        if (recent >= MAX_ORDERS_PER_HOUR) {
            return error(HttpStatus.TOO_MANY_REQUESTS, "too_many_orders",
                    "You've started " + MAX_ORDERS_PER_HOUR + " payments in the last hour. Please wait a while "
                            + "and try again, or contact us if a payment went wrong.");
        }
        if (!razorpay.isConfigured()) {
            return error(HttpStatus.SERVICE_UNAVAILABLE, "payments_not_configured",
                    "Payments aren't set up yet. The Razorpay keys are missing on the server.");
        }
        PlanEntity plan = plans.findById(request.planId()).orElse(null);
        if (plan == null || plan.getAmountPaise() <= 0) {
            return error(HttpStatus.BAD_REQUEST, "plan_not_purchasable",
                    "That plan can't be purchased online.");
        }

        try {
            String receipt = "rc_" + UUID.randomUUID().toString().substring(0, 18);
            String orderId = razorpay.createOrder(plan.getAmountPaise(), CURRENCY, receipt);
            payments.save(new PaymentEntity(user.getId(), plan.getId(), orderId, plan.getAmountPaise(), CURRENCY));
            return ResponseEntity.ok(Map.of(
                    "orderId", orderId,
                    "amount", plan.getAmountPaise(),
                    "currency", CURRENCY,
                    "keyId", razorpay.getKeyId(),
                    "planName", plan.getName()
            ));
        } catch (Exception e) {
            return error(HttpStatus.BAD_GATEWAY, "payment_provider_error",
                    "Could not start the payment. Please try again.");
        }
    }

    @PostMapping("/verify")
    public ResponseEntity<?> verify(@AuthenticationPrincipal User user,
                                    @Valid @RequestBody VerifyRequest request) {
        PaymentEntity payment = payments.findByRazorpayOrderId(request.orderId()).orElse(null);
        // The order must exist and belong to the logged-in user.
        if (payment == null || !payment.getUserId().equals(user.getId())) {
            return error(HttpStatus.NOT_FOUND, "order_not_found", "We couldn't find that payment.");
        }
        if (PaymentEntity.PAID.equals(payment.getStatus())) {
            return ResponseEntity.ok(Map.of("planId", payment.getPlanId()));
        }
        if (!razorpay.verifySignature(request.orderId(), request.paymentId(), request.signature())) {
            return error(HttpStatus.BAD_REQUEST, "invalid_signature",
                    "Payment could not be verified.");
        }

        payment.markPaid(request.paymentId());
        payments.save(payment);
        return ResponseEntity.ok(Map.of("planId", payment.getPlanId()));
    }

    /**
     * Razorpay tells us directly when a payment is captured (POST /api/payments/webhook), so a
     * customer who paid but closed the browser before the page could confirm still gets Pro.
     * Only events signed with the webhook secret are accepted; each payment is applied once.
     * Unknown orders are acknowledged (200) so Razorpay doesn't keep retrying them.
     */
    @PostMapping("/webhook")
    public ResponseEntity<?> webhook(@org.springframework.web.bind.annotation.RequestHeader(
                                             value = "X-Razorpay-Signature", required = false) String signature,
                                     @RequestBody String body) {
        if (!razorpay.isWebhookConfigured()) {
            return error(HttpStatus.NOT_FOUND, "webhook_off", "Webhooks are not set up on this server.");
        }
        if (!razorpay.verifyWebhook(body, signature)) {
            return error(HttpStatus.UNAUTHORIZED, "invalid_signature", "The webhook signature is not valid.");
        }
        try {
            com.fasterxml.jackson.databind.JsonNode event = new com.fasterxml.jackson.databind.ObjectMapper().readTree(body);
            String type = event.path("event").asText("");
            if (!"payment.captured".equals(type) && !"order.paid".equals(type)) {
                return ResponseEntity.ok(Map.of("ignored", type));
            }
            com.fasterxml.jackson.databind.JsonNode p = event.path("payload").path("payment").path("entity");
            String orderId = p.path("order_id").asText("");
            String paymentId = p.path("id").asText("");
            long amount = p.path("amount").asLong(-1);
            PaymentEntity payment = orderId.isEmpty() ? null : payments.findByRazorpayOrderId(orderId).orElse(null);
            if (payment == null || paymentId.isEmpty()) {
                return ResponseEntity.ok(Map.of("ignored", "unknown order"));
            }
            if (PaymentEntity.PAID.equals(payment.getStatus())) {
                return ResponseEntity.ok(Map.of("status", "already paid"));
            }
            // The amount must match what our server asked for when it created the order.
            if (amount != payment.getAmountPaise()) {
                return error(HttpStatus.BAD_REQUEST, "amount_mismatch", "The amount doesn't match the order.");
            }
            payment.markPaid(paymentId);
            payments.save(payment);
            return ResponseEntity.ok(Map.of("status", "paid"));
        } catch (Exception e) {
            return error(HttpStatus.BAD_REQUEST, "bad_event", "The webhook body could not be read.");
        }
    }

    /** One paid payment, for the account's own billing history. */
    public record HistoryRow(String paidAt, String planId, long amountPaise, String currency, String paymentId) {}

    /** The signed-in account's paid payments, newest first (only its own). */
    @GetMapping("/history")
    public java.util.List<HistoryRow> history(@AuthenticationPrincipal User user) {
        java.util.List<HistoryRow> rows = new java.util.ArrayList<>();
        for (PaymentEntity p : payments.findByUserIdAndStatusOrderByPaidAtAsc(user.getId(), PaymentEntity.PAID)) {
            if (p.getPaidAt() != null) {
                rows.add(0, new HistoryRow(p.getPaidAt().toString(), p.getPlanId(), p.getAmountPaise(),
                        p.getCurrency(), p.getRazorpayPaymentId()));
            }
        }
        return rows;
    }

    @GetMapping("/plan")
    public Map<String, String> currentPlan(@AuthenticationPrincipal User user) {
        // Includes expiry (a payment covers one month), complimentary accounts and admins.
        return Map.of("planId", planService.limitsFor(user.getEmail()).planId());
    }

    private static ResponseEntity<ApiError> error(HttpStatus status, String code, String message) {
        return ResponseEntity.status(status).body(new ApiError(code, message));
    }
}
