package com.rootcause.server.alerts;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.stereotype.Component;

import java.util.Properties;

/**
 * Sends alerts by email through an SMTP server. It is OFF unless the server
 * owner provides SMTP settings (SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD,
 * SMTP_FROM); the password is read from the environment and never stored in the
 * database. For Gmail use smtp.gmail.com, port 587 and an "app password".
 */
@Component
public class EmailSender implements AlertSender {

    private final String host;
    private final String from;
    private final JavaMailSender mailSender;

    @Autowired
    public EmailSender(@Value("${app.mail.host:}") String host,
                       @Value("${app.mail.port:587}") int port,
                       @Value("${app.mail.username:}") String username,
                       @Value("${app.mail.password:}") String password,
                       @Value("${app.mail.from:}") String from) {
        this(host, from.isBlank() ? username : from, build(host, port, username, password));
    }

    /** For tests: use a ready-made mail sender. */
    EmailSender(String host, String from, JavaMailSender mailSender) {
        this.host = host == null ? "" : host.trim();
        this.from = from == null ? "" : from.trim();
        this.mailSender = mailSender;
    }

    private static JavaMailSender build(String host, int port, String username, String password) {
        if (host == null || host.isBlank()) {
            return null;
        }
        JavaMailSenderImpl impl = new JavaMailSenderImpl();
        impl.setHost(host.trim());
        impl.setPort(port);
        if (username != null && !username.isBlank()) {
            impl.setUsername(username);
            impl.setPassword(password);
        }
        Properties props = impl.getJavaMailProperties();
        props.put("mail.smtp.auth", String.valueOf(username != null && !username.isBlank()));
        props.put("mail.smtp.starttls.enable", String.valueOf(port == 587));
        props.put("mail.smtp.connectiontimeout", "10000");
        props.put("mail.smtp.timeout", "10000");
        props.put("mail.smtp.writetimeout", "10000");
        return impl;
    }

    /** True when the server owner has set up an SMTP server. */
    public boolean isConfigured() {
        return !host.isBlank() && mailSender != null && !from.isBlank();
    }

    @Override
    public String kind() {
        return "email";
    }

    @Override
    public void send(String address, String subject, String text) {
        if (!isConfigured()) {
            throw new AlertDeliveryException("Email isn't set up on this server (no SMTP settings were provided).");
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(address);
        message.setSubject(subject == null || subject.isBlank() ? "Root-Cause Engine alert" : subject);
        message.setText(text);
        try {
            mailSender.send(message);
        } catch (MailException e) {
            // The cause can contain the server name; keep the message generic and safe.
            throw new AlertDeliveryException("The email couldn't be sent. Check the SMTP settings on the server.");
        }
    }
}
