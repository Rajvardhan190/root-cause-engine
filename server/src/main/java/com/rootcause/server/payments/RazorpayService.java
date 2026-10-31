package com.rootcause.server.payments;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;

/**
 * Talks to Razorpay. The secret key never leaves the server: it comes from the
 * RAZORPAY_KEY_SECRET environment variable and is only used to (1) create an
 * order and (2) check the HMAC signature Razorpay returns after payment.
 * The browser can never mark a payment as paid by itself.
 */
@Service
public class RazorpayService {

    private static final String ORDERS_URL = "https://api.razorpay.com/v1/orders";

    private final String keyId;
    private final String keySecret;
    private final String webhookSecret;
    private final ObjectMapper mapper;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    public RazorpayService(
            @Value("${app.razorpay.key-id:}") String keyId,
            @Value("${app.razorpay.key-secret:}") String keySecret,
            @Value("${app.razorpay.webhook-secret:}") String webhookSecret,
            ObjectMapper mapper
    ) {
        this.keyId = keyId == null ? "" : keyId.trim();
        this.keySecret = keySecret == null ? "" : keySecret.trim();
        this.webhookSecret = webhookSecret == null ? "" : webhookSecret.trim();
        this.mapper = mapper;
    }

    public boolean isWebhookConfigured() {
        return !webhookSecret.isEmpty();
    }

    /**
     * Verifies a webhook from Razorpay: the X-Razorpay-Signature header is
     * HMAC-SHA256 of the exact request body with the webhook secret (set in the
     * Razorpay dashboard), so nobody else can send fake "payment captured" events.
     */
    public boolean verifyWebhook(String body, String signature) {
        return isWebhookConfigured() && body != null && hmacMatches(webhookSecret, body, signature);
    }

    private static boolean hmacMatches(String secret, String message, String signature) {
        if (signature == null) {
            return false;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String expectedHex = HexFormat.of().formatHex(mac.doFinal(message.getBytes(StandardCharsets.UTF_8)));
            // Constant-time comparison so timing can't leak the signature.
            return MessageDigest.isEqual(
                    expectedHex.getBytes(StandardCharsets.UTF_8),
                    signature.trim().toLowerCase(java.util.Locale.ROOT).getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            return false;
        }
    }

    public boolean isConfigured() {
        return !keyId.isEmpty() && !keySecret.isEmpty();
    }

    /** Public key id — safe to send to the browser (Checkout needs it). */
    public String getKeyId() {
        return keyId;
    }

    /** Creates a Razorpay order and returns its id. */
    public String createOrder(long amountPaise, String currency, String receipt) throws Exception {
        String body = mapper.writeValueAsString(Map.of(
                "amount", amountPaise,
                "currency", currency,
                "receipt", receipt
        ));
        String auth = Base64.getEncoder()
                .encodeToString((keyId + ":" + keySecret).getBytes(StandardCharsets.UTF_8));

        HttpRequest request = HttpRequest.newBuilder(URI.create(ORDERS_URL))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Basic " + auth)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();

        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() / 100 != 2) {
            throw new IllegalStateException("Razorpay order failed (HTTP " + response.statusCode() + ")");
        }
        JsonNode json = mapper.readTree(response.body());
        return json.get("id").asText();
    }

    /** Verifies Razorpay's signature: HMAC-SHA256(orderId + "|" + paymentId, secret). */
    public boolean verifySignature(String orderId, String paymentId, String signature) {
        return isConfigured() && hmacMatches(keySecret, orderId + "|" + paymentId, signature);
    }
}
