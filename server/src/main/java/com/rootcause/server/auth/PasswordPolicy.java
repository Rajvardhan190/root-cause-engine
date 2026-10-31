package com.rootcause.server.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Set;

/**
 * What makes a password acceptable: 8 to 64 characters, not one of the most
 * common passwords, not built from the account's own email, and (when the
 * internet is reachable) not found in a known data leak.
 *
 * The leak check uses the free "Pwned Passwords" service from Have I Been
 * Pwned with k-anonymity: only the first 5 characters of the password's SHA-1
 * fingerprint are sent, never the password, and the service can't tell which
 * password was checked. If the service can't be reached, the check is skipped
 * (it never blocks signing up).
 */
@Component
public class PasswordPolicy {

    private static final Logger LOG = LoggerFactory.getLogger(PasswordPolicy.class);

    public static final int MIN = 8;
    public static final int MAX = 64;

    /** The most common passwords and patterns (lower case). */
    private static final Set<String> COMMON = Set.of(
            "password", "password1", "password12", "password123", "password1234", "passw0rd", "p@ssw0rd", "p@ssword",
            "12345678", "123456789", "1234567890", "12345678910", "11111111", "00000000", "88888888", "87654321",
            "qwertyuiop", "qwerty123", "qwerty12", "1q2w3e4r", "1qaz2wsx", "zaq12wsx", "asdfghjkl", "asdf1234",
            "iloveyou", "iloveyou1", "letmein1", "welcome1", "welcome123", "admin123", "administrator", "abc12345",
            "abcd1234", "football", "baseball", "superman", "sunshine", "princess", "starwars", "whatever",
            "trustno1", "dragon12", "monkey12", "master12", "shadow12", "michael1", "jennifer", "computer",
            "internet", "changeme", "default1", "secret12", "qwerty1234", "1234qwer", "q1w2e3r4", "aa123456",
            "myspace1", "football1", "baseball1", "charlie1", "liverpool", "chelsea1", "arsenal1", "india123",
            "rootcause", "rootcause1", "rootcauseengine");

    /** Looks a SHA-1 prefix up in the leak list; returns the service's answer text. Swappable for tests. */
    public interface BreachLookup {
        String range(String sha1Prefix) throws Exception;
    }

    private final boolean checkBreaches;
    private final BreachLookup lookup;

    @org.springframework.beans.factory.annotation.Autowired
    public PasswordPolicy(@Value("${app.auth.check-breached-passwords:true}") boolean checkBreaches) {
        this(checkBreaches, pwnedPasswords());
    }

    PasswordPolicy(boolean checkBreaches, BreachLookup lookup) {
        this.checkBreaches = checkBreaches;
        this.lookup = lookup;
    }

    /** Why this password isn't acceptable, or null when it is. */
    public String problem(String password, String email) {
        if (password == null || password.length() < MIN || password.length() > MAX) {
            return "Password must be " + MIN + " to " + MAX + " characters.";
        }
        String lower = password.toLowerCase(Locale.ROOT);
        if (COMMON.contains(lower) || lower.chars().distinct().count() <= 2) {
            return "That password is too easy to guess. Try a few unrelated words together.";
        }
        if (email != null) {
            String local = email.toLowerCase(Locale.ROOT).split("@")[0];
            if (local.length() >= 4 && lower.contains(local)) {
                return "Your password shouldn't contain your email address.";
            }
        }
        long leaks = timesLeaked(password);
        if (leaks > 0) {
            return "That password has appeared in known data leaks (" + leaks + (leaks == 1 ? " time" : " times")
                    + "), so attackers try it first. Please pick a different one.";
        }
        return null;
    }

    /** How often the password appears in known leaks; 0 when not found, disabled or unreachable. */
    long timesLeaked(String password) {
        if (!checkBreaches) {
            return 0;
        }
        try {
            String hash = HexFormat.of().withUpperCase().formatHex(
                    MessageDigest.getInstance("SHA-1").digest(password.getBytes(StandardCharsets.UTF_8)));
            String body = lookup.range(hash.substring(0, 5));
            String suffix = hash.substring(5);
            for (String line : body.split("\r?\n")) {
                int colon = line.indexOf(':');
                if (colon > 0 && line.substring(0, colon).trim().equalsIgnoreCase(suffix)) {
                    long count = Long.parseLong(line.substring(colon + 1).trim());
                    return count; // padding entries have a count of 0
                }
            }
            return 0;
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        } catch (Exception e) {
            LOG.debug("Leaked-password check skipped: {}", e.toString());
            return 0;
        }
    }

    private static BreachLookup pwnedPasswords() {
        HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();
        return prefix -> {
            HttpRequest request = HttpRequest.newBuilder(URI.create("https://api.pwnedpasswords.com/range/" + prefix))
                    .timeout(Duration.ofSeconds(4))
                    .header("User-Agent", "RootCauseEngine-PasswordCheck")
                    // Padding hides from network observers how many results came back.
                    .header("Add-Padding", "true")
                    .GET()
                    .build();
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new IllegalStateException("HTTP " + response.statusCode());
            }
            return response.body();
        };
    }
}
