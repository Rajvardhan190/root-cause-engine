package com.rootcause.server.auth;

import com.rootcause.server.auth.dto.LoginRequest;
import com.rootcause.server.auth.dto.SignupRequest;
import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

/**
 * Account creation and credential checking — the core of the auth milestone.
 *
 * Passwords are never stored or compared in plaintext: signup hashes with
 * BCrypt, login verifies against that hash. Sign-up always creates a normal
 * user: the administrator comes only from the server's own settings (see
 * AdminBootstrap), so no request, and no "first to register an email", can
 * become ADMIN.
 *
 * When the server can send email, a new account must prove it owns its email
 * address with a 6-digit code before it can sign in.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    private final PasswordPolicy passwordPolicy;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            PasswordPolicy passwordPolicy
    ) {
        this.passwordPolicy = passwordPolicy;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.dummyHash = passwordEncoder.encode("not-a-real-password-" + UUID.randomUUID());
    }

    /** Checked against when the email is unknown, so a wrong email takes as long as a wrong password. */
    private final String dummyHash;

    /** The answer to a wrong confirmation code (also used where no code exists, so the two look the same). */
    public static final String WRONG_VERIFY_CODE = "That code isn't right. Check the newest email from us.";

    /** How long an email-verification code stays valid. */
    private static final long VERIFY_CODE_TTL_MINUTES = 30;
    private static final java.security.SecureRandom RANDOM = new java.security.SecureRandom();

    /** A new account (always a normal user); unverified when the server will email it a code. */
    @Transactional
    public User signup(SignupRequest request, boolean requireEmailVerification) {
        String email = normalizeEmail(request.email());

        if (userRepository.existsByEmail(email)) {
            throw new EmailAlreadyExistsException("An account with that email already exists.");
        }
        requireGoodPassword(request.password(), email);

        User user = new User(
                request.name().trim(),
                email,
                request.company().trim(),
                passwordEncoder.encode(request.password()),
                Role.USER
        );
        user.setEmailVerified(!requireEmailVerification);
        return userRepository.save(user);
    }

    /** A fresh 6-digit code to confirm the account's email (only its fingerprint is stored). */
    @Transactional
    public String newVerificationCode(User account) {
        User user = userRepository.findById(account.getId())
                .orElseThrow(() -> new InvalidCredentialsException("This account no longer exists."));
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        user.setVerifyCode(fingerprint(code));
        user.setVerifyCodeExpiresAt(Instant.now().plus(VERIFY_CODE_TTL_MINUTES, ChronoUnit.MINUTES));
        userRepository.save(user);
        return code;
    }

    /** Confirms the email with the code that was sent to it; the code works once. */
    @Transactional
    public User verifyEmail(UUID userId, String code) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new InvalidCredentialsException("This account no longer exists."));
        if (user.isEmailVerified()) {
            return user;
        }
        String typed = code == null ? "" : code.trim();
        if (user.getVerifyCode() == null || user.getVerifyCodeExpiresAt() == null
                || user.getVerifyCodeExpiresAt().isBefore(Instant.now())) {
            throw new InvalidCredentialsException("This code has expired. Ask for a new one.");
        }
        if (typed.isEmpty() || !java.security.MessageDigest.isEqual(
                fingerprint(typed).getBytes(java.nio.charset.StandardCharsets.UTF_8),
                user.getVerifyCode().getBytes(java.nio.charset.StandardCharsets.UTF_8))) {
            throw new InvalidCredentialsException(WRONG_VERIFY_CODE);
        }
        user.setEmailVerified(true);
        user.setVerifyCode(null);
        user.setVerifyCodeExpiresAt(null);
        return userRepository.save(user);
    }

    @Transactional
    public User authenticate(LoginRequest request) {
        String email = normalizeEmail(request.email());

        // Use the same error whether the email is unknown or the password is
        // wrong, so the response doesn't reveal which emails are registered.
        Optional<User> found = userRepository.findByEmail(email);
        if (found.isEmpty()) {
            // Same work as a real check, so the response time doesn't reveal which emails exist.
            passwordEncoder.matches(request.password(), dummyHash);
            throw new InvalidCredentialsException("Incorrect email or password.");
        }
        User user = found.get();

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new InvalidCredentialsException("Incorrect email or password.");
        }
        // The password is known right now, so an older, weaker hash can be replaced quietly.
        if (passwordEncoder.upgradeEncoding(user.getPasswordHash())) {
            user.setPasswordHash(passwordEncoder.encode(request.password()));
            user = userRepository.save(user);
        }
        return user;
    }

    /** How long a password-reset token stays valid. */
    private static final long RESET_TOKEN_TTL_MINUTES = 30;

    /**
     * Start a password reset: if an account with this email exists, generate a
     * fresh reset token (valid for {@link #RESET_TOKEN_TTL_MINUTES} minutes),
     * store it, and return it. Returns empty if no such account exists.
     *
     * In a production app the token would be emailed to the user as a link and
     * never returned here. This app has no mail server, so the controller hands
     * the token back to the user directly to complete the reset.
     */
    @Transactional
    public Optional<String> createPasswordResetToken(String rawEmail) {
        String email = normalizeEmail(rawEmail);
        Optional<User> maybeUser = userRepository.findByEmail(email);
        // The demo account has no real mailbox and must never get a password; it's entered without one.
        if (maybeUser.isEmpty() || com.rootcause.server.demo.DemoWorkspace.EMAIL.equals(email)) {
            return Optional.empty();
        }
        User user = maybeUser.get();
        String token = UUID.randomUUID().toString().replace("-", "");
        // Only a fingerprint of the code is stored, so a copy of the database can't be used to reset passwords.
        user.setResetToken(fingerprint(token));
        user.setResetTokenExpiresAt(Instant.now().plus(RESET_TOKEN_TTL_MINUTES, ChronoUnit.MINUTES));
        userRepository.save(user);
        return Optional.of(token);
    }

    /**
     * Finish a password reset: validate the token (exists + not expired), set
     * the new BCrypt-hashed password, and clear the token so it can't be
     * reused.
     */
    @Transactional
    public void resetPassword(String token, String newPassword) {
        String trimmed = token == null ? "" : token.trim();
        if (trimmed.isEmpty()) {
            throw new InvalidResetTokenException("This reset code is invalid.");
        }
        User user = userRepository.findByResetToken(fingerprint(trimmed))
                .orElseThrow(() -> new InvalidResetTokenException(
                        "This reset code is invalid or has already been used."));

        if (user.getResetTokenExpiresAt() == null
                || user.getResetTokenExpiresAt().isBefore(Instant.now())) {
            throw new InvalidResetTokenException(
                    "This reset code has expired. Please request a new one.");
        }
        requireGoodPassword(newPassword, user.getEmail());

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setResetToken(null);
        // The code reached the account's mailbox, so the email is proven too.
        user.setEmailVerified(true);
        user.setResetTokenExpiresAt(null);
        // A new password signs the account out everywhere else.
        user.bumpTokenVersion();
        userRepository.save(user);
    }

    /** Change the password of a signed-in account; the current password must be right. */
    @Transactional
    public User changePassword(User account, String currentPassword, String newPassword) {
        User user = userRepository.findById(account.getId())
                .orElseThrow(() -> new InvalidCredentialsException("This account no longer exists."));
        if (currentPassword == null || !passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new InvalidCredentialsException("Your current password isn't right.");
        }
        if (passwordEncoder.matches(newPassword == null ? "" : newPassword, user.getPasswordHash())) {
            throw new WeakPasswordException("The new password must be different from the current one.");
        }
        requireGoodPassword(newPassword, user.getEmail());
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.bumpTokenVersion();
        return userRepository.save(user);
    }

    /** Remembers when the account last signed in (shown on the account page). */
    @Transactional
    public User recordLogin(User account) {
        return userRepository.findById(account.getId()).map(u -> {
            u.setLastLoginAt(Instant.now());
            return userRepository.save(u);
        }).orElse(account);
    }

    public Optional<User> findUser(UUID id) {
        return userRepository.findById(id);
    }

    /** "Sign out everywhere": every login token issued so far stops working. Returns the account for a fresh token. */
    @Transactional
    public User signOutEverywhere(User account) {
        User user = userRepository.findById(account.getId())
                .orElseThrow(() -> new InvalidCredentialsException("This account no longer exists."));
        user.bumpTokenVersion();
        return userRepository.save(user);
    }

    /** Does this password belong to the account? (Used before risky changes such as deleting it.) */
    public boolean passwordMatches(User user, String password) {
        return password != null && passwordEncoder.matches(password, user.getPasswordHash());
    }

    private void requireGoodPassword(String password, String email) {
        String problem = passwordPolicy.problem(password, email);
        if (problem != null) {
            throw new WeakPasswordException(problem);
        }
    }

    static String fingerprint(String code) {
        try {
            return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256")
                    .digest(code.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(java.util.Locale.ROOT);
    }
}
