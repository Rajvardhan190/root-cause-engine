package com.rootcause.server.payments;

import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Razorpay's "payment captured" webhook: only correctly signed events with the right amount count. */
@SpringBootTest(properties = "app.razorpay.webhook-secret=test-webhook-secret")
@AutoConfigureMockMvc
@Transactional
class PaymentWebhookIntegrationTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private PaymentRepository payments;
    @Autowired
    private UserRepository users;

    private static String sign(String body, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
    }

    private static String event(String orderId, long amount) {
        return "{\"event\":\"payment.captured\",\"payload\":{\"payment\":{\"entity\":{\"id\":\"pay_test1\","
                + "\"order_id\":\"" + orderId + "\",\"amount\":" + amount + ",\"status\":\"captured\"}}}}";
    }

    private String newOrder() {
        User u = users.save(new User("ZZ Payer", "zz-payer-" + UUID.randomUUID() + "@test.local", "ZZ", "hash", Role.USER));
        String orderId = "order_zz" + UUID.randomUUID().toString().substring(0, 8);
        payments.save(new PaymentEntity(u.getId(), "pro", orderId, 49900, "INR"));
        return orderId;
    }

    @Test
    void aSignedCapturedPaymentActivatesTheOrderOnce() throws Exception {
        String orderId = newOrder();
        String body = event(orderId, 49900);
        mvc.perform(post("/api/payments/webhook").contentType(MediaType.APPLICATION_JSON)
                        .header("X-Razorpay-Signature", sign(body, "test-webhook-secret")).content(body))
                .andExpect(status().isOk());
        assertEquals(PaymentEntity.PAID, payments.findByRazorpayOrderId(orderId).orElseThrow().getStatus());
        // Razorpay may send the same event again: still fine, nothing changes.
        mvc.perform(post("/api/payments/webhook").contentType(MediaType.APPLICATION_JSON)
                        .header("X-Razorpay-Signature", sign(body, "test-webhook-secret")).content(body))
                .andExpect(status().isOk());
    }

    @Test
    void aForgedOrMismatchedEventIsRefused() throws Exception {
        String orderId = newOrder();
        String body = event(orderId, 49900);
        mvc.perform(post("/api/payments/webhook").contentType(MediaType.APPLICATION_JSON)
                        .header("X-Razorpay-Signature", sign(body, "someone-elses-secret")).content(body))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/payments/webhook").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
        String cheap = event(orderId, 100);
        mvc.perform(post("/api/payments/webhook").contentType(MediaType.APPLICATION_JSON)
                        .header("X-Razorpay-Signature", sign(cheap, "test-webhook-secret")).content(cheap))
                .andExpect(status().isBadRequest());
        assertEquals("CREATED", payments.findByRazorpayOrderId(orderId).orElseThrow().getStatus());
    }
}
