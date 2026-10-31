package com.rootcause.server.auth;

import com.rootcause.server.alerts.SecretBox;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Two-step login with an authenticator app. After the password, the person
 * also types the 6-digit code from their phone, so a stolen or guessed
 * password alone is not enough to get in.
 *
 * The secret is stored encrypted. Ten one-time recovery codes are given when
 * it is switched on, for a lost phone; only their fingerprints are stored.
 */
@Service
public class TwoStepService {

    public static final String ISSUER = "Root-Cause Engine";
    static final int RECOVERY_CODES = 10;
    private static final String CODE_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    public record Setup(String secret, String otpauthUrl) {
    }

    private final UserRepository users;
    private final SecretBox box;
    private final AuthService auth;
    private final Clock clock;

    @org.springframework.beans.factory.annotation.Autowired
    public TwoStepService(UserRepository users, SecretBox box, AuthService auth) {
        this(users, box, auth, Clock.systemUTC());
    }

    TwoStepService(UserRepository users, SecretBox box, AuthService auth, Clock clock) {
        this.users = users;
        this.box = box;
        this.auth = auth;
        this.clock = clock;
    }

    /** Step 1: a new secret to scan. Two-step login is not on until a code from it is confirmed. */
    @Transactional
    public Setup start(User account) {
        User user = reload(account);
        if (user.isTotpEnabled()) {
            throw new WeakPasswordException("Two-step login is already on. Turn it off first to set up a new phone.");
        }
        String secret = Totp.newSecret();
        user.setTotpSecret(box.encrypt(secret));
        users.save(user);
        return new Setup(secret, Totp.otpauthUrl(secret, user.getEmail(), ISSUER));
    }

    /** Step 2: confirm with a code from the app; returns the one-time recovery codes (shown once). */
    @Transactional
    public List<String> enable(User account, String code) {
        User user = reload(account);
        if (user.isTotpEnabled()) {
            throw new WeakPasswordException("Two-step login is already on.");
        }
        if (user.getTotpSecret() == null) {
            throw new WeakPasswordException("Start the setup first.");
        }
        long step = Totp.matchingStep(box.decrypt(user.getTotpSecret()), code, now(), user.getTotpLastStep());
        if (step < 0) {
            throw new WeakPasswordException("That code isn't right. Check the time on your phone and try the newest code.");
        }
        user.setTotpEnabled(true);
        user.setTotpLastStep(step);
        List<String> codes = newRecoveryCodes(user);
        users.save(user);
        return codes;
    }

    /** Switch it off: needs the password AND a current code (or a recovery code). */
    @Transactional
    public void disable(User account, String password, String code) {
        User user = reload(account);
        if (!auth.passwordMatches(user, password)) {
            throw new InvalidCredentialsException("Your password isn't right.");
        }
        if (user.isTotpEnabled() && !acceptCode(user, code)) {
            throw new InvalidCredentialsException("That code isn't right.");
        }
        user.setTotpEnabled(false);
        user.setTotpSecret(null);
        user.setRecoveryCodes(null);
        user.setTotpLastStep(0);
        users.save(user);
    }

    /** Admin support: switch two-step login off for someone who lost their phone and recovery codes. */
    @Transactional
    public void adminReset(User account) {
        User user = reload(account);
        user.setTotpEnabled(false);
        user.setTotpSecret(null);
        user.setRecoveryCodes(null);
        user.setTotpLastStep(0);
        users.save(user);
    }

    /** New recovery codes (the old ones stop working); needs a current code. */
    @Transactional
    public List<String> regenerateRecoveryCodes(User account, String code) {
        User user = reload(account);
        if (!user.isTotpEnabled() || !acceptCode(user, code)) {
            throw new InvalidCredentialsException("That code isn't right.");
        }
        List<String> codes = newRecoveryCodes(user);
        users.save(user);
        return codes;
    }

    /** The second step of a login: a code from the app, or one of the recovery codes (used up). */
    @Transactional
    public boolean verifyForLogin(User account, String code) {
        User user = reload(account);
        boolean ok = user.isTotpEnabled() && acceptCode(user, code);
        if (ok) {
            users.save(user);
        }
        return ok;
    }

    public int recoveryCodesLeft(User account) {
        String stored = reload(account).getRecoveryCodes();
        return stored == null || stored.isBlank() ? 0 : stored.split(",").length;
    }

    // ------------------------------------------------------------------

    private boolean acceptCode(User user, String code) {
        if (code == null || user.getTotpSecret() == null) {
            return false;
        }
        long step = Totp.matchingStep(box.decrypt(user.getTotpSecret()), code, now(), user.getTotpLastStep());
        if (step >= 0) {
            user.setTotpLastStep(step);
            return true;
        }
        // A recovery code works once.
        String typed = code.trim().toLowerCase(java.util.Locale.ROOT).replace(" ", "");
        if (user.getRecoveryCodes() == null || typed.isEmpty()) {
            return false;
        }
        String fp = AuthService.fingerprint(typed);
        List<String> left = new ArrayList<>(Arrays.asList(user.getRecoveryCodes().split(",")));
        if (left.remove(fp)) {
            user.setRecoveryCodes(String.join(",", left));
            return true;
        }
        return false;
    }

    private List<String> newRecoveryCodes(User user) {
        List<String> codes = new ArrayList<>();
        List<String> fingerprints = new ArrayList<>();
        for (int i = 0; i < RECOVERY_CODES; i++) {
            StringBuilder c = new StringBuilder();
            for (int k = 0; k < 10; k++) {
                if (k == 5) {
                    c.append('-');
                }
                c.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            }
            codes.add(c.toString());
            fingerprints.add(AuthService.fingerprint(c.toString()));
        }
        user.setRecoveryCodes(String.join(",", fingerprints));
        return codes;
    }

    private User reload(User account) {
        return users.findById(account.getId())
                .orElseThrow(() -> new InvalidCredentialsException("This account no longer exists."));
    }

    private long now() {
        return clock.instant().getEpochSecond();
    }
}
