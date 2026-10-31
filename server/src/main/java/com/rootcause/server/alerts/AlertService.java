package com.rootcause.server.alerts;

import com.rootcause.server.alerts.ChannelValidator.Validated;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Creates alert channels (checking and encrypting what the person entered) and
 * delivers messages to them through the right sender. Nothing secret ever
 * leaves this class in readable form except to the sender that needs it.
 */
@Service
public class AlertService {

    /** What a send attempt came to. {@code message} is safe to show. */
    public record SendResult(boolean ok, String message) {
    }

    /** The details a person enters to add a channel. */
    public record ChannelRequest(String kind, String name, String webhookUrl, String botToken, String chatId,
                                 String email) {
    }

    private final AlertChannelRepository channels;
    private final SecretBox box;
    private final EmailSender emailSender;
    private final Map<String, AlertSender> senders = new HashMap<>();

    public AlertService(AlertChannelRepository channels, SecretBox box, List<AlertSender> allSenders,
                        EmailSender emailSender) {
        this.channels = channels;
        this.box = box;
        this.emailSender = emailSender;
        for (AlertSender s : allSenders) {
            senders.put(s.kind(), s);
        }
    }

    public boolean emailAvailable() {
        return emailSender.isConfigured();
    }

    /**
     * Validates and stores a new channel. Throws IllegalArgumentException with a
     * message meant for the person if anything is wrong.
     */
    public AlertChannelEntity create(String createdBy, ChannelRequest request) {
        Validated v = ChannelValidator.validate(request.kind(), request.webhookUrl(), request.botToken(),
                request.chatId(), request.email());
        if (v.kind().equals("email") && !emailAvailable()) {
            throw new IllegalArgumentException("Email isn't set up on this server. The person running the server "
                    + "needs to provide SMTP settings first (see the docs). Discord and Telegram work without it.");
        }
        String name = request.name() == null ? "" : request.name().trim();
        if (name.isEmpty()) {
            throw new IllegalArgumentException("Give the channel a name, for example \"Team Discord\".");
        }
        if (name.length() > 80) {
            throw new IllegalArgumentException("The name is too long (80 characters at most).");
        }
        return channels.save(new AlertChannelEntity(v.kind(), name, box.encrypt(v.target()), v.hint(),
                createdBy == null ? "unknown" : createdBy));
    }

    /** Delivers a message to one channel and remembers how it went. Never throws. */
    public SendResult send(AlertChannelEntity channel, String subject, String text) {
        AlertSender sender = senders.get(channel.getKind());
        if (sender == null) {
            return remember(channel, new SendResult(false, "This kind of channel isn't supported."));
        }
        String target;
        try {
            target = box.decrypt(channel.getTargetEncrypted());
        } catch (IllegalStateException e) {
            return remember(channel, new SendResult(false,
                    "This channel's saved details can't be read any more (the alert key changed). Add it again."));
        }
        try {
            sender.send(target, subject, text);
            return remember(channel, new SendResult(true, "Sent."));
        } catch (AlertDeliveryException e) {
            return remember(channel, new SendResult(false, e.getMessage()));
        } catch (RuntimeException e) {
            return remember(channel, new SendResult(false, "Something went wrong while sending."));
        }
    }

    private SendResult remember(AlertChannelEntity channel, SendResult result) {
        channel.recordResult(result.ok(), result.message());
        channels.save(channel);
        return result;
    }
}
