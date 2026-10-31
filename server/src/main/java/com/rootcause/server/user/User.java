package com.rootcause.server.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

/**
 * A registered user account.
 *
 * The table is created automatically by Hibernate from this class (see
 * spring.jpa.hibernate.ddl-auto in application.properties), so there is no
 * hand-written SQL schema to keep in sync.
 *
 * Note what is NOT here: the plaintext password. Only {@code passwordHash}
 * (a BCrypt hash) is ever stored — see AuthService.
 */
@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false)
    private String name;

    /** Unique, stored lower-cased and trimmed so lookups are case-insensitive. */
    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String company;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    /** Set when a password reset is requested; cleared once it's used. Null
     *  the rest of the time. (Columns added automatically by ddl-auto=update.) */
    @Column(name = "reset_token")
    private String resetToken;

    @Column(name = "reset_token_expires_at")
    private Instant resetTokenExpiresAt;

    /** Goes up by one to sign the account out everywhere: older login tokens stop working. */
    @Column(name = "token_version", nullable = false)
    @org.hibernate.annotations.ColumnDefault("0")
    private int tokenVersion;

    /** Two-step login: the authenticator-app secret, encrypted. Null when never set up. */
    @Column(name = "totp_secret", columnDefinition = "text")
    private String totpSecret;

    @Column(name = "totp_enabled", nullable = false)
    @org.hibernate.annotations.ColumnDefault("false")
    private boolean totpEnabled;

    /** The account removed the sample data (Acme Shop), so it isn't added again. */
    @Column(name = "sample_data_off", nullable = false)
    @org.hibernate.annotations.ColumnDefault("false")
    private boolean sampleDataOff;

    public boolean isSampleDataOff() {
        return sampleDataOff;
    }

    public void setSampleDataOff(boolean sampleDataOff) {
        this.sampleDataOff = sampleDataOff;
    }

    /** The owner proved the email is theirs (a code sent to it). Accounts from before verification count as proven. */
    @Column(name = "email_verified", nullable = false)
    @org.hibernate.annotations.ColumnDefault("true")
    private boolean emailVerified = true;

    /** Fingerprint of the current email-verification code, and when it stops working. */
    @Column(name = "verify_code", length = 64)
    private String verifyCode;

    @Column(name = "verify_code_expires_at")
    private Instant verifyCodeExpiresAt;

    public boolean isEmailVerified() {
        return emailVerified;
    }

    public void setEmailVerified(boolean emailVerified) {
        this.emailVerified = emailVerified;
    }

    public String getVerifyCode() {
        return verifyCode;
    }

    public void setVerifyCode(String verifyCode) {
        this.verifyCode = verifyCode;
    }

    public Instant getVerifyCodeExpiresAt() {
        return verifyCodeExpiresAt;
    }

    public void setVerifyCodeExpiresAt(Instant verifyCodeExpiresAt) {
        this.verifyCodeExpiresAt = verifyCodeExpiresAt;
    }

    /** The last 30-second step a code was accepted for, so a code can't be used twice. */
    @Column(name = "totp_last_step", nullable = false)
    @org.hibernate.annotations.ColumnDefault("0")
    private long totpLastStep;

    /** One-time recovery codes for a lost phone, stored only as SHA-256 hashes, comma separated. */
    @Column(name = "recovery_codes", columnDefinition = "text")
    private String recoveryCodes;

    @Column(name = "last_login_at")
    private Instant lastLoginAt;

    public int getTokenVersion() { return tokenVersion; }
    public void bumpTokenVersion() { this.tokenVersion++; }
    public String getTotpSecret() { return totpSecret; }
    public void setTotpSecret(String totpSecret) { this.totpSecret = totpSecret; }
    public boolean isTotpEnabled() { return totpEnabled; }
    public void setTotpEnabled(boolean totpEnabled) { this.totpEnabled = totpEnabled; }
    public long getTotpLastStep() { return totpLastStep; }
    public void setTotpLastStep(long totpLastStep) { this.totpLastStep = totpLastStep; }
    public String getRecoveryCodes() { return recoveryCodes; }
    public void setRecoveryCodes(String recoveryCodes) { this.recoveryCodes = recoveryCodes; }
    public Instant getLastLoginAt() { return lastLoginAt; }
    public void setLastLoginAt(Instant lastLoginAt) { this.lastLoginAt = lastLoginAt; }

    protected User() {
        // Required by JPA.
    }

    public User(String name, String email, String company, String passwordHash, Role role) {
        this.name = name;
        this.email = email;
        this.company = company;
        this.passwordHash = passwordHash;
        this.role = role;
        this.createdAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getCompany() {
        return company;
    }

    public void setCompany(String company) {
        this.company = company;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public String getResetToken() {
        return resetToken;
    }

    public void setResetToken(String resetToken) {
        this.resetToken = resetToken;
    }

    public Instant getResetTokenExpiresAt() {
        return resetTokenExpiresAt;
    }

    public void setResetTokenExpiresAt(Instant resetTokenExpiresAt) {
        this.resetTokenExpiresAt = resetTokenExpiresAt;
    }
}
