package com.rootcause.server.auth;

import com.rootcause.server.auth.dto.AuthResponse;
import com.rootcause.server.auth.dto.ForgotPasswordRequest;
import com.rootcause.server.auth.dto.ForgotPasswordResponse;
import com.rootcause.server.auth.dto.LoginRequest;
import com.rootcause.server.auth.dto.ResetPasswordRequest;
import com.rootcause.server.auth.dto.SignupRequest;
import com.rootcause.server.auth.dto.UserDto;
import com.rootcause.server.security.JwtService;
import com.rootcause.server.user.User;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.Optional;

/**
 * Authentication endpoints.
 *
 *   POST /api/auth/signup          -> create account, returns { token, user }
 *   POST /api/auth/login           -> sign in, returns { token, user }
 *   GET  /api/auth/me              -> the current user (requires a Bearer token)
 *   POST /api/auth/forgot-password -> start a reset, returns { message, token }
 *   POST /api/auth/reset-password  -> finish a reset with a token + new password
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final JwtService jwtService;
    private final LoginThrottle throttle;
    private final com.rootcause.server.alerts.EmailSender mail;
    private final boolean codeInResponse;
    private final TwoStepService twoStep;
    private final com.rootcause.server.demo.SampleData sampleData;
    private final com.rootcause.server.security.AuthCookies cookies;
    private final boolean signupEnabled;

    public AuthController(AuthService authService, JwtService jwtService, LoginThrottle throttle,
                          com.rootcause.server.alerts.EmailSender mail,
                          @org.springframework.beans.factory.annotation.Value("${app.auth.reset-code-in-response:false}")
                          boolean codeInResponse, TwoStepService twoStep,
                          com.rootcause.server.demo.SampleData sampleData,
                          com.rootcause.server.security.AuthCookies cookies,
                          @org.springframework.beans.factory.annotation.Value("${app.signup.enabled:true}")
                          boolean signupEnabled) {
        this.signupEnabled = signupEnabled;
        this.cookies = cookies;
        this.sampleData = sampleData;
        this.twoStep = twoStep;
        this.authService = authService;
        this.jwtService = jwtService;
        this.throttle = throttle;
        this.mail = mail;
        this.codeInResponse = codeInResponse;
    }

    private static String emailKey(String email) {
        return email == null ? "" : email.trim().toLowerCase(java.util.Locale.ROOT);
    }

    /**
     * Signs the browser in with the HttpOnly session cookie. The token is also in the body for
     * programs that call the API directly; the website never stores it (it uses the cookie).
     */
    private ResponseEntity<AuthResponse> signedIn(HttpStatus status, User user, Boolean remember,
                                                  jakarta.servlet.http.HttpServletRequest http,
                                                  jakarta.servlet.http.HttpServletResponse response) {
        boolean keep = !Boolean.FALSE.equals(remember);
        String token = jwtService.generateToken(user, keep);
        cookies.signIn(http, response, token, keep);
        return ResponseEntity.status(status).body(AuthResponse.signedIn(token, UserDto.from(user)));
    }

    /** Sign out: removes the session cookie. */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(jakarta.servlet.http.HttpServletRequest http,
                                       jakarta.servlet.http.HttpServletResponse response) {
        cookies.signOut(http, response);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/signup")
    public ResponseEntity<AuthResponse> signup(@Valid @RequestBody SignupRequest request,
                                               jakarta.servlet.http.HttpServletRequest http,
                                               jakarta.servlet.http.HttpServletResponse response) {
        if (!signupEnabled) {
            throw new org.springframework.web.server.ResponseStatusException(HttpStatus.FORBIDDEN,
                    "New accounts are closed on this site. You can explore the live demo without one.");
        }
        throttle.checkSignup(http.getRemoteAddr());
        // When this server can send email, the new account must prove it owns the address first.
        User user;
        try {
            user = authService.signup(request, mail.isConfigured());
        } catch (EmailAlreadyExistsException e) {
            if (!mail.isConfigured()) {
                throw e; // without email there's no other way to tell the person
            }
            // Don't reveal that the email has an account: answer exactly like a new sign-up ("check your
            // email"), and tell the real owner by email instead.
            throttle.signedUp(http.getRemoteAddr());
            warnExistingOwner(request.email(), http.getRemoteAddr());
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(AuthResponse.needsVerification(jwtService.generateVerifyTicket(java.util.UUID.randomUUID())));
        }
        throttle.signedUp(http.getRemoteAddr());
        // Every new account starts with the sample shop, so each section has something to show.
        try {
            sampleData.addFor(user.getEmail());
        } catch (RuntimeException ignored) {
            // Sample data is a nice-to-have; the account itself is created either way.
        }
        if (!user.isEmailVerified()) {
            sendVerificationCode(user, http.getRemoteAddr(), true);
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(AuthResponse.needsVerification(jwtService.generateVerifyTicket(user)));
        }
        return signedIn(HttpStatus.CREATED, user, true, http, response);
    }

    public record VerifyRequest(String ticket, String code, Boolean remember) {
    }

    /** Confirm the email with the 6-digit code we sent, then sign in. */
    @PostMapping("/verify-email")
    public ResponseEntity<?> verifyEmail(@RequestBody VerifyRequest request, jakarta.servlet.http.HttpServletRequest http,
                                         jakarta.servlet.http.HttpServletResponse response) {
        java.util.UUID ticketId = request == null || request.ticket() == null
                ? null : jwtService.parseVerifyTicket(request.ticket());
        if (ticketId == null) {
            return ticketExpired();
        }
        Optional<User> found = authService.findUser(ticketId);
        if (found.isEmpty()) {
            // The sign-up was for an email that already had an account: no code exists, and the answer
            // looks exactly like a wrong code.
            throw new InvalidCredentialsException(AuthService.WRONG_VERIFY_CODE);
        }
        String account = emailKey(found.get().getEmail());
        throttle.check(account, http.getRemoteAddr());
        User user;
        try {
            user = authService.verifyEmail(found.get().getId(), request.code());
        } catch (InvalidCredentialsException e) {
            throttle.failed(account, http.getRemoteAddr());
            throw e;
        }
        throttle.succeeded(account);
        if (user.isTotpEnabled()) {
            return ResponseEntity.ok(AuthResponse.needsCode(jwtService.generateTwoStepTicket(user)));
        }
        return signedIn(HttpStatus.OK, authService.recordLogin(user), request.remember(), http, response);
    }

    public record ResendRequest(String ticket) {
    }

    /** Send a new verification code (limited per account and address, so it can't flood a mailbox). */
    @PostMapping("/verify-email/resend")
    public ResponseEntity<?> resendVerification(@RequestBody ResendRequest request,
                                                jakarta.servlet.http.HttpServletRequest http) {
        java.util.UUID ticketId = request == null || request.ticket() == null
                ? null : jwtService.parseVerifyTicket(request.ticket());
        if (ticketId == null) {
            return ticketExpired();
        }
        // For a sign-up with an already-registered email there is no account behind the ticket:
        // the same answer, so it can't be told apart.
        Optional<User> found = authService.findUser(ticketId);
        if (found.isPresent() && !found.get().isEmailVerified()) {
            sendVerificationCode(found.get(), http.getRemoteAddr(), false);
        }
        return ResponseEntity.ok(Map.of("message", "We've sent a new code. Check your inbox (and spam folder)."));
    }

    /** Someone tried to sign up with an email that already has an account: tell its owner (within the email limits). */
    private void warnExistingOwner(String rawEmail, String address) {
        String account = emailKey(rawEmail);
        try {
            throttle.checkEmail(account, address);
        } catch (LoginThrottle.TooManyAttemptsException e) {
            return;
        }
        throttle.emailSent(account, address);
        try {
            mail.send(account, "Someone tried to create an account with your email",
                    "Someone just tried to sign up to Root-Cause Engine with this email address, which already "
                            + "has an account.\n\nIf it was you: log in instead, or use \"Forgot password\" if you "
                            + "don't remember your password.\nIf it wasn't you: nothing changed and you can ignore "
                            + "this email.");
        } catch (RuntimeException ignored) {
            // Best effort; the answer to the sign-up is the same either way.
        }
    }

    private static ResponseEntity<?> ticketExpired() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(new com.rootcause.server.web.ApiError(
                "ticket_expired", "This took too long. Please log in again to get a new code."));
    }

    /**
     * Emails a new confirmation code, within the email limits. {@code quiet}: when the limit is
     * reached, skip sending instead of answering "too many" (a code went out a moment ago anyway).
     */
    private void sendVerificationCode(User user, String address, boolean quiet) {
        String account = emailKey(user.getEmail());
        try {
            throttle.checkEmail(account, address);
        } catch (LoginThrottle.TooManyAttemptsException e) {
            if (quiet) {
                return;
            }
            throw e;
        }
        throttle.emailSent(account, address);
        String code = authService.newVerificationCode(user);
        try {
            mail.send(user.getEmail(), "Your Root-Cause Engine confirmation code",
                    "Welcome to Root-Cause Engine!\n\nYour confirmation code is: " + code
                            + "\n\nIt works for 30 minutes. If you didn't create an account, ignore this email.");
        } catch (RuntimeException e) {
            // The person can ask for a new code.
        }
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request,
                                              jakarta.servlet.http.HttpServletRequest http,
                                              jakarta.servlet.http.HttpServletResponse response) {
        String account = emailKey(request.email());
        String address = http.getRemoteAddr();
        throttle.check(account, address);
        User user;
        try {
            user = authService.authenticate(request);
        } catch (InvalidCredentialsException e) {
            throttle.failed(account, address);
            throw e;
        }
        if (!user.isEmailVerified()) {
            // Right password, but the email isn't confirmed yet: send a code (within the email limits).
            sendVerificationCode(user, address, true);
            return ResponseEntity.ok(AuthResponse.needsVerification(jwtService.generateVerifyTicket(user)));
        }
        if (user.isTotpEnabled()) {
            // Right password; now the code from the authenticator app is needed too.
            return ResponseEntity.ok(AuthResponse.needsCode(jwtService.generateTwoStepTicket(user)));
        }
        throttle.succeeded(account);
        return signedIn(HttpStatus.OK, authService.recordLogin(user), request.remember(), http, response);
    }

    public record TwoStepRequest(String ticket, String code, Boolean remember) {
    }

    /** Finish a two-step login with the code from the authenticator app (or a recovery code). */
    @PostMapping("/login/two-step")
    public ResponseEntity<?> loginTwoStep(@RequestBody TwoStepRequest request,
                                          jakarta.servlet.http.HttpServletRequest http,
                                          jakarta.servlet.http.HttpServletResponse response) {
        java.util.UUID userId = request == null || request.ticket() == null
                ? null : jwtService.parseTwoStepTicket(request.ticket());
        Optional<User> found = userId == null ? Optional.empty() : authService.findUser(userId);
        if (found.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(new com.rootcause.server.web.ApiError(
                    "ticket_expired", "This sign-in took too long. Please enter your email and password again."));
        }
        User user = found.get();
        String account = emailKey(user.getEmail());
        throttle.check(account, http.getRemoteAddr());
        if (!twoStep.verifyForLogin(user, request.code())) {
            throttle.failed(account, http.getRemoteAddr());
            throw new InvalidCredentialsException("That code isn't right. Use the newest code from your app.");
        }
        throttle.succeeded(account);
        return signedIn(HttpStatus.OK, authService.recordLogin(user), request.remember(), http, response);
    }

    @GetMapping("/me")
    public ResponseEntity<UserDto> me(@AuthenticationPrincipal User user) {
        // The JwtAuthFilter sets the authenticated User as the principal; if
        // we reach here the token was valid, so user is non-null.
        return ResponseEntity.ok(UserDto.from(user));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<ForgotPasswordResponse> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequest request, jakarta.servlet.http.HttpServletRequest http) {
        // Limited per account and per address (its own limit, separate from wrong passwords, so asking
        // for codes can neither flood someone's inbox nor lock them out of logging in).
        String account = emailKey(request.email());
        throttle.checkEmail(account, http.getRemoteAddr());
        throttle.emailSent(account, http.getRemoteAddr());

        Optional<String> token = authService.createPasswordResetToken(request.email());
        // The answer never says whether the email has an account (that would let anyone test emails).
        // The code itself goes ONLY to the account's mailbox. Showing it on screen is a local-computer
        // convenience (RESET_CODE_IN_RESPONSE=true) and must stay off on a server other people use.
        if (token.isPresent() && codeInResponse) {
            return ResponseEntity.ok(new ForgotPasswordResponse(
                    "Use the reset code below to set a new password.", token.get()));
        }
        if (token.isPresent() && mail.isConfigured()) {
            try {
                mail.send(account, "Your Root-Cause Engine reset code",
                        "Someone asked to reset the password of this account.\n\nYour reset code is: " + token.get()
                                + "\n\nIt works for 30 minutes. If this wasn't you, ignore this email: "
                                + "your password stays the same.");
            } catch (RuntimeException e) {
                // Same answer either way; the person can ask again.
            }
        }
        String message = mail.isConfigured()
                ? "If an account exists for that email, we've sent it a reset code. Check your inbox."
                : "If an account exists for that email, a reset code was created. This server can't send email, "
                        + "so ask an administrator for the code (Admin Console, Users).";
        return ResponseEntity.ok(new ForgotPasswordResponse(message, null));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Map<String, String>> resetPassword(
            @Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request.token(), request.newPassword());
        return ResponseEntity.ok(Map.of(
                "message", "Your password has been reset. You can now log in."));
    }
}
