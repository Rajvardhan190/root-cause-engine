package com.rootcause.server.alerts;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Checks what a person typed for a new alert channel, and turns it into the
 * single secret string to store plus a masked hint to show. Only Discord's own
 * web address and a well-formed Telegram bot are accepted, so the server can
 * never be pointed at an arbitrary address.
 */
public final class ChannelValidator {

    private ChannelValidator() {
    }

    /** What to store: the secret target, and a safe description of it. */
    public record Validated(String kind, String target, String hint) {
    }

    private static final Pattern DISCORD = Pattern.compile(
            "^https://(?:(?:ptb|canary)\\.)?(?:discord|discordapp)\\.com/api/(?:v\\d+/)?webhooks/(\\d{15,25})/([A-Za-z0-9_-]{20,120})$");
    private static final Pattern SLACK = Pattern.compile(
            "^https://hooks\\.slack\\.com/services/T[A-Z0-9]{6,15}/B[A-Z0-9]{6,15}/([A-Za-z0-9]{20,40})$");
    private static final Pattern TELEGRAM_TOKEN = Pattern.compile("^\\d{6,12}:[A-Za-z0-9_-]{30,50}$");
    private static final Pattern TELEGRAM_CHAT = Pattern.compile("^(?:-?\\d{3,20}|@[A-Za-z][A-Za-z0-9_]{4,31})$");
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]{1,64}@[^@\\s]{1,190}\\.[^@\\s]{2,}$");

    /** Throws IllegalArgumentException with a message meant for the person if something is wrong. */
    public static Validated validate(String kind, String webhookUrl, String botToken, String chatId, String email) {
        String k = kind == null ? "" : kind.trim().toLowerCase(Locale.ROOT);
        return switch (k) {
            case "discord" -> discord(webhookUrl);
            case "telegram" -> telegram(botToken, chatId);
            case "slack" -> slack(webhookUrl);
            case "email" -> email(email);
            default -> throw new IllegalArgumentException("Choose Discord, Slack, Telegram or email.");
        };
    }

    private static Validated slack(String url) {
        String u = url == null ? "" : url.trim();
        var m = SLACK.matcher(u);
        if (!m.matches()) {
            throw new IllegalArgumentException("That doesn't look like a Slack webhook link. In Slack, add the "
                    + "\"Incoming WebHooks\" app (or create an app with Incoming Webhooks), pick a channel, then copy "
                    + "the link that starts with https://hooks.slack.com/services/");
        }
        String secret = m.group(1);
        return new Validated("slack", u, "Slack webhook ending …" + secret.substring(secret.length() - 4));
    }

    private static Validated discord(String url) {
        String u = url == null ? "" : url.trim();
        var m = DISCORD.matcher(u);
        if (!m.matches()) {
            throw new IllegalArgumentException("That doesn't look like a Discord webhook link. In Discord open "
                    + "Server Settings > Integrations > Webhooks > New Webhook, then choose Copy Webhook URL.");
        }
        String token = m.group(2);
        return new Validated("discord", u, "Discord webhook ending …" + token.substring(token.length() - 4));
    }

    private static Validated telegram(String token, String chat) {
        String t = token == null ? "" : token.trim();
        String c = chat == null ? "" : chat.trim();
        if (!TELEGRAM_TOKEN.matcher(t).matches()) {
            throw new IllegalArgumentException("That doesn't look like a Telegram bot token. Create a bot by "
                    + "messaging @BotFather in Telegram; it gives you a token like 123456789:ABC...");
        }
        if (!TELEGRAM_CHAT.matcher(c).matches()) {
            throw new IllegalArgumentException("The chat id should be a number (like 123456789, or -100123456789 "
                    + "for a group) or a channel name starting with @.");
        }
        return new Validated("telegram", t + "|" + c,
                "Telegram chat " + c + " (bot ending …" + t.substring(t.length() - 4) + ")");
    }

    private static Validated email(String address) {
        String a = address == null ? "" : address.trim();
        if (a.length() > 254 || !EMAIL.matcher(a).matches()) {
            throw new IllegalArgumentException("Enter a valid email address.");
        }
        int at = a.indexOf('@');
        return new Validated("email", a, "Email to " + a.charAt(0) + "***" + a.substring(at));
    }
}
