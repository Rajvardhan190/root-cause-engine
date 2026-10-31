package com.rootcause.server.alerts;

/** Delivers an alert message to one kind of destination. */
public interface AlertSender {

    /** "discord", "telegram" or "email". */
    String kind();

    /**
     * @param target  the decrypted secret destination (webhook link, "token|chat", or address)
     * @param subject a short title (used as the email subject; chat apps ignore it)
     * @param text    the message
     * @throws AlertDeliveryException with a message safe to show (it never contains the secret)
     */
    void send(String target, String subject, String text) throws AlertDeliveryException;
}
