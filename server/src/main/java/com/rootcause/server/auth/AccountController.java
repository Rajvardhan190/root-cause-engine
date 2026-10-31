package com.rootcause.server.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rootcause.server.alerts.AlertChannelRepository;
import com.rootcause.server.auth.dto.AuthResponse;
import com.rootcause.server.auth.dto.UserDto;
import com.rootcause.server.catalog.ServiceDto;
import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceLinkRepository;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.cleanup.AccountDeletion;
import com.rootcause.server.incidents.IncidentDto;
import com.rootcause.server.incidents.IncidentNoteRepository;
import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.security.JwtService;
import com.rootcause.server.security.Tenancy;
import com.rootcause.server.statuspage.StatusPageRepository;
import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.web.ApiError;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The signed-in person's own account and its security (requires a valid Bearer token).
 *
 *   GET    /api/account                        -> account details and security status
 *   POST   /api/account/password               {currentPassword, newPassword} -> new token
 *   POST   /api/account/sign-out-everywhere    -> every other session ends; returns a new token for this one
 *   POST   /api/account/two-step/setup         -> secret + QR link (not on until confirmed)
 *   POST   /api/account/two-step/enable        {code} -> on; returns one-time recovery codes
 *   POST   /api/account/two-step/disable       {password, code}
 *   POST   /api/account/two-step/recovery-codes {code} -> new recovery codes
 *   GET    /api/account/export                 -> all of the account's data, as a JSON file
 *   DELETE /api/account                        {password} -> delete the account and everything in it
 */
@RestController
@RequestMapping("/api/account")
public class AccountController {

    public record AccountDto(String name, String email, String company, String role, String createdAt,
                             String lastLoginAt, boolean twoStepEnabled, int recoveryCodesLeft) {
    }

    public record PasswordRequest(String currentPassword, String newPassword) {
    }

    public record CodeRequest(String code) {
    }

    public record DisableRequest(String password, String code) {
    }

    public record DeleteRequest(String password) {
    }

    private final AuthService auth;
    private final TwoStepService twoStep;
    private final JwtService jwt;
    private final AccountDeletion deletion;
    private final ServiceRepository services;
    private final ServiceLinkRepository links;
    private final IncidentRepository incidents;
    private final IncidentNoteRepository notes;
    private final AlertChannelRepository channels;
    private final StatusPageRepository pages;
    private final ObjectMapper mapper;
    private final com.rootcause.server.pricing.PlanService planService;
    private final com.rootcause.server.security.AuthCookies cookies;

    public AccountController(AuthService auth, TwoStepService twoStep, JwtService jwt, AccountDeletion deletion,
                             ServiceRepository services, ServiceLinkRepository links, IncidentRepository incidents,
                             IncidentNoteRepository notes, AlertChannelRepository channels, StatusPageRepository pages,
                             ObjectMapper mapper, com.rootcause.server.pricing.PlanService planService,
                             com.rootcause.server.security.AuthCookies cookies) {
        this.cookies = cookies;
        this.planService = planService;
        this.auth = auth;
        this.twoStep = twoStep;
        this.jwt = jwt;
        this.deletion = deletion;
        this.services = services;
        this.links = links;
        this.incidents = incidents;
        this.notes = notes;
        this.channels = channels;
        this.pages = pages;
        this.mapper = mapper;
    }

    @GetMapping
    public ResponseEntity<AccountDto> account(@AuthenticationPrincipal User principal) {
        User user = auth.findUser(principal.getId()).orElse(principal);
        return ResponseEntity.ok(new AccountDto(user.getName(), user.getEmail(), user.getCompany(),
                user.getRole().name().toLowerCase(java.util.Locale.ROOT), user.getCreatedAt().toString(),
                user.getLastLoginAt() == null ? null : user.getLastLoginAt().toString(),
                user.isTotpEnabled(), user.isTotpEnabled() ? twoStep.recoveryCodesLeft(user) : 0));
    }

    /** The plan, what it allows, and how much of it is used. */
    @GetMapping("/plan")
    public ResponseEntity<com.rootcause.server.pricing.PlanService.Usage> plan(@AuthenticationPrincipal User principal) {
        return ResponseEntity.ok(planService.usageFor(principal.getEmail()));
    }

    /** A new password signs every other session out; this one gets a fresh token. */
    @PostMapping("/password")
    public ResponseEntity<AuthResponse> changePassword(@AuthenticationPrincipal User principal,
                                                       @RequestBody PasswordRequest request,
                                                       jakarta.servlet.http.HttpServletRequest http,
                                                       jakarta.servlet.http.HttpServletResponse response) {
        User user = auth.changePassword(principal, request.currentPassword(), request.newPassword());
        return renewed(user, http, response);
    }

    @PostMapping("/sign-out-everywhere")
    public ResponseEntity<AuthResponse> signOutEverywhere(@AuthenticationPrincipal User principal,
                                                          jakarta.servlet.http.HttpServletRequest http,
                                                          jakarta.servlet.http.HttpServletResponse response) {
        User user = auth.signOutEverywhere(principal);
        return renewed(user, http, response);
    }

    /**
     * The session continues with a fresh token. The website (signed in with the HttpOnly cookie) gets
     * a new cookie and NO token in the body, so a script in the page could never read one; programs
     * that sign in with an Authorization header get the token in the body as before.
     */
    private ResponseEntity<AuthResponse> renewed(User user, jakarta.servlet.http.HttpServletRequest http,
                                                 jakarta.servlet.http.HttpServletResponse response) {
        if (http.getHeader("Authorization") != null) {
            return ResponseEntity.ok(AuthResponse.signedIn(jwt.generateToken(user), UserDto.from(user)));
        }
        boolean remember = cookies.remembered(http);
        cookies.signIn(http, response, jwt.generateToken(user, remember), remember);
        return ResponseEntity.ok(AuthResponse.signedIn(null, UserDto.from(user)));
    }

    @PostMapping("/two-step/setup")
    public ResponseEntity<TwoStepService.Setup> setupTwoStep(@AuthenticationPrincipal User principal) {
        return ResponseEntity.ok(twoStep.start(principal));
    }

    @PostMapping("/two-step/enable")
    public ResponseEntity<Map<String, List<String>>> enableTwoStep(@AuthenticationPrincipal User principal,
                                                                   @RequestBody CodeRequest request) {
        return ResponseEntity.ok(Map.of("recoveryCodes", twoStep.enable(principal, request.code())));
    }

    @PostMapping("/two-step/disable")
    public ResponseEntity<Void> disableTwoStep(@AuthenticationPrincipal User principal,
                                               @RequestBody DisableRequest request) {
        twoStep.disable(principal, request.password(), request.code());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/two-step/recovery-codes")
    public ResponseEntity<Map<String, List<String>>> newRecoveryCodes(@AuthenticationPrincipal User principal,
                                                                      @RequestBody CodeRequest request) {
        return ResponseEntity.ok(Map.of("recoveryCodes", twoStep.regenerateRecoveryCodes(principal, request.code())));
    }

    /** Everything stored about the account, to keep or move elsewhere. Secrets are never included. */
    @GetMapping("/export")
    public ResponseEntity<byte[]> export(@AuthenticationPrincipal User principal) throws Exception {
        User user = auth.findUser(principal.getId()).orElse(principal);
        List<ServiceEntity> mine = services.findAllOwned();
        Set<String> ids = new java.util.HashSet<>();
        mine.forEach(s -> ids.add(s.getId()));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("exportedAt", Instant.now().toString());
        data.put("account", Map.of("name", user.getName(), "email", user.getEmail(), "company", user.getCompany(),
                "createdAt", user.getCreatedAt().toString(), "twoStepEnabled", user.isTotpEnabled()));
        data.put("services", mine.stream().map(s -> ServiceDto.from(s, mapper, List.of())).toList());
        data.put("connections", links.findAll().stream()
                .filter(l -> ids.contains(l.getFromServiceId()))
                .map(l -> Map.of("from", l.getFromServiceId(), "to", l.getToServiceId())).toList());
        data.put("incidents", incidents.findAllOrdered().stream()
                .filter(i -> ids.contains(i.getServiceId()))
                .map(i -> Map.of("incident", IncidentDto.from(i), "notes", notes.findByIncidentIdOrderByIdAsc(i.getId())
                        .stream().map(n -> Map.of("author", n.getAuthor(), "text", n.getText(),
                                "at", n.getCreatedAt().toString())).toList()))
                .toList());
        data.put("alertChannels", channels.findAll().stream()
                .filter(c -> Tenancy.isCurrent(Tenancy.normalize(c.getCreatedBy())))
                .map(c -> Map.of("kind", c.getKind(), "name", c.getName(), "target", c.getTargetHint(),
                        "enabled", c.isEnabled())).toList());
        data.put("statusPages", pages.findAll().stream()
                .filter(p -> Tenancy.isCurrent(p.getOwner()))
                .map(p -> Map.of("project", p.getProject(), "link", "/status/" + p.getSlug(), "enabled", p.isEnabled()))
                .toList());

        byte[] json = mapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(data);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"root-cause-engine-my-data.json\"")
                .contentType(MediaType.APPLICATION_JSON)
                .body(json);
    }

    /** Delete the account and everything in it. Needs the password, so an unattended open session can't do it. */
    @DeleteMapping
    public ResponseEntity<?> deleteAccount(@AuthenticationPrincipal User principal, @RequestBody DeleteRequest request) {
        User user = auth.findUser(principal.getId()).orElse(principal);
        if (!auth.passwordMatches(user, request == null ? null : request.password())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new ApiError("invalid_credentials", "Your password isn't right."));
        }
        if (user.getRole() == Role.ADMIN) {
            return ResponseEntity.badRequest().body(new ApiError("admin_account",
                    "An administrator account can't delete itself here. Ask another admin, or make someone else admin first."));
        }
        deletion.delete(user);
        return ResponseEntity.noContent().build();
    }
}
