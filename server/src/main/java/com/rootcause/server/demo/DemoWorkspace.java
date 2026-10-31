package com.rootcause.server.demo;

import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.util.Base64;

/**
 * The read-only demo account behind "Explore the live demo"
 * (demo@rootcause.io). It is created on start-up with a random password
 * nobody knows; {@link SampleData} then gives it the Acme Shop like every
 * account, and {@link DemoReadOnly} stops visitors from changing anything.
 */
@Component
@Order(10)
public class DemoWorkspace implements ApplicationRunner {

    public static final String EMAIL = "demo@rootcause.io";

    private final boolean enabled;
    private final UserRepository users;
    private final PasswordEncoder passwords;

    public DemoWorkspace(@Value("${app.demo.enabled:true}") boolean enabled, UserRepository users,
                         PasswordEncoder passwords) {
        this.enabled = enabled;
        this.users = users;
        this.passwords = passwords;
    }

    public boolean isEnabled() {
        return enabled;
    }

    /** The demo account, if it exists. */
    public User user() {
        return users.findByEmail(EMAIL).orElse(null);
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled || users.findByEmail(EMAIL).isPresent()) {
            return;
        }
        byte[] secret = new byte[32];
        new SecureRandom().nextBytes(secret);
        users.save(new User("Demo visitor", EMAIL, "Acme Shop (demo company)",
                passwords.encode(Base64.getEncoder().encodeToString(secret)), Role.USER));
    }
}
