package com.rootcause.server.alerts;

import com.rootcause.server.alerts.AlertService.SendResult;
import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.signals.SignalEntity;
import com.rootcause.server.signals.SignalRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/**
 * Warns before a website's security certificate runs out, because an expired
 * certificate takes a site down for every visitor at once. A warning goes out
 * at 14 days left, again at 3 days, and when it has expired: once each, as a
 * Recent Signal and to the owner's alert channels.
 */
@Component
public class CertificateWatcher {

    private static final Logger LOG = LoggerFactory.getLogger(CertificateWatcher.class);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyyy-MM-dd").withZone(ZoneId.of("UTC"));
    private static final DateTimeFormatter CLOCK = DateTimeFormatter.ofPattern("HH:mm:ss");
    static final String EVENT = "CERT";

    private final ServiceRepository services;
    private final AlertChannelRepository channels;
    private final AlertLogRepository log;
    private final AlertService alerts;
    private final SignalRepository signals;

    public CertificateWatcher(ServiceRepository services, AlertChannelRepository channels, AlertLogRepository log,
                              AlertService alerts, SignalRepository signals) {
        this.services = services;
        this.channels = channels;
        this.log = log;
        this.alerts = alerts;
        this.signals = signals;
    }

    /** Days left (rounded down; negative once expired). */
    static long daysLeft(Instant expires, Instant now) {
        return Math.floorDiv(Duration.between(now, expires).getSeconds(), 86_400L);
    }

    /** Which warning is due: 14 or 3 (days left), 0 (expired), or null (nothing yet). */
    static Integer stage(long daysLeft) {
        if (daysLeft < 0) {
            return 0;
        }
        if (daysLeft <= 3) {
            return 3;
        }
        if (daysLeft <= 14) {
            return 14;
        }
        return null;
    }

    static String message(String serviceName, Instant expires, long daysLeft, String issuer) {
        String who = issuer == null ? "" : " (issued by " + issuer + ")";
        if (daysLeft < 0) {
            return "🔴 The security certificate of " + serviceName + " has EXPIRED" + who + ". Visitors now see a "
                    + "security warning. Renew it now (for Let's Encrypt: run your renewal, e.g. certbot renew).";
        }
        return "🟠 The security certificate of " + serviceName + " expires in " + daysLeft
                + (daysLeft == 1 ? " day" : " days") + ", on " + DAY.format(expires) + who + ". Renew it before "
                + "then, or check that automatic renewal is working.";
    }

    @Scheduled(initialDelay = 60_000, fixedDelay = 6 * 60 * 60 * 1000)
    public void tick() {
        try {
            runOnce(Instant.now());
        } catch (Exception e) {
            LOG.warn("Certificate check failed: {}", e.toString());
        }
    }

    public void runOnce(Instant now) {
        for (ServiceEntity s : services.findByHealthCheckUrlIsNotNull()) {
            if (s.getCertExpiresAt() == null || s.isPaused()) {
                continue;
            }
            Instant expires;
            try {
                expires = Instant.parse(s.getCertExpiresAt());
            } catch (Exception e) {
                continue;
            }
            long days = daysLeft(expires, now);
            Integer stage = stage(days);
            if (stage == null) {
                continue;
            }
            // One key per certificate and stage, so each warning is given once.
            String key = "cert-" + DAY.format(expires) + "-" + stage;
            String text = message(s.getName(), expires, days, s.getCertIssuer());

            String signalId = ("sig-" + key + "-" + s.getId());
            if (signalId.length() > 250) {
                signalId = signalId.substring(0, 250);
            }
            if (!signals.existsById(signalId)) {
                signals.save(SignalEntity.create(signalId, LocalTime.now().format(CLOCK), s.getId(), "CERT_EXPIRY",
                        text, stage == 14 ? "warning" : "critical", signals.minDisplayOrder() - 1));
            }

            for (AlertChannelEntity channel : channels.findByEnabledTrue()) {
                if (!AlertDispatcher.belongsTo(channel, s.getOwner())
                        || log.existsByChannelIdAndIncidentIdAndEvent(channel.getId(), key, EVENT)) {
                    continue;
                }
                SendResult result = alerts.send(channel, "Certificate warning: " + s.getName(), text);
                log.save(new AlertLogEntity(channel.getId(), channel.getName(), key, s.getId(), EVENT,
                        result.ok() ? AlertLogEntity.SENT : AlertLogEntity.FAILED, result.message()));
            }
        }
    }
}
