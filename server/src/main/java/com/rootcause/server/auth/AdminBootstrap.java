package com.rootcause.server.auth;

import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

/**
 * The administrator comes from the server's private settings, never from a
 * sign-up form:
 *
 *  - ADMIN_EMAIL is the owner's own email address (a mailbox they control).
 *  - At start-up, if that account exists and its email is verified, it is
 *    made ADMIN.
 *  - On a brand-new server where it doesn't exist yet, it is created from
 *    ADMIN_INITIAL_PASSWORD (16+ characters; remove the setting afterwards).
 *
 * Before this, whoever signed up first with the admin email became admin.
 */
@Component
@Order(2)
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(AdminBootstrap.class);
    static final int MIN_INITIAL_PASSWORD = 16;

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final String email;
    private final String initialPassword;

    public AdminBootstrap(UserRepository users, PasswordEncoder encoder,
                          @Value("${app.admin-email}") String email,
                          @Value("${app.admin-initial-password:}") String initialPassword) {
        this.users = users;
        this.encoder = encoder;
        this.email = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        this.initialPassword = initialPassword == null ? "" : initialPassword;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (email.isEmpty()) {
            LOG.warn("ADMIN_EMAIL is not set: no administrator is created or promoted.");
            return;
        }
        users.findByEmail(email).ifPresentOrElse(user -> {
            if (user.getRole() == Role.ADMIN) {
                return;
            }
            if (!user.isEmailVerified()) {
                LOG.warn("The account {} exists but hasn't verified its email, so it is NOT made admin.", email);
                return;
            }
            user.setRole(Role.ADMIN);
            users.save(user);
            LOG.info("{} is now the administrator (ADMIN_EMAIL).", email);
        }, () -> {
            if (initialPassword.length() < MIN_INITIAL_PASSWORD) {
                LOG.warn("No account for ADMIN_EMAIL yet. Set ADMIN_INITIAL_PASSWORD ({}+ characters) once to create it.",
                        MIN_INITIAL_PASSWORD);
                return;
            }
            users.save(new User("Administrator", email, "Admin", encoder.encode(initialPassword), Role.ADMIN));
            LOG.info("Administrator account {} created. Remove ADMIN_INITIAL_PASSWORD from the settings now.", email);
        });
    }
}
