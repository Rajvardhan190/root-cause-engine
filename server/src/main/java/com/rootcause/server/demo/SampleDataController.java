package com.rootcause.server.demo;

import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import com.rootcause.server.web.ApiError;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * The signed-in account's sample data (the made-up Acme Shop):
 *
 *   GET    /api/account/sample-data  -> { on }
 *   POST   /api/account/sample-data  -> add it (again)
 *   DELETE /api/account/sample-data  -> remove all of it (and don't add it back)
 */
@RestController
@RequestMapping("/api/account/sample-data")
public class SampleDataController {

    private final SampleData sample;
    private final UserRepository users;

    public SampleDataController(SampleData sample, UserRepository users) {
        this.sample = sample;
        this.users = users;
    }

    @GetMapping
    public Map<String, Boolean> status(@AuthenticationPrincipal User user) {
        return Map.of("on", sample.hasSample(user.getEmail()), "available", sample.isEnabled());
    }

    @PostMapping
    public ResponseEntity<?> add(@AuthenticationPrincipal User user) {
        if (!sample.isEnabled()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(new ApiError("sample_off", "Sample data is switched off on this server."));
        }
        setOff(user, false);
        sample.addFor(user.getEmail());
        return ResponseEntity.ok(Map.of("on", true));
    }

    @DeleteMapping
    public Map<String, Boolean> remove(@AuthenticationPrincipal User user) {
        setOff(user, true);
        sample.removeFor(user.getEmail());
        return Map.of("on", false);
    }

    private void setOff(User principal, boolean off) {
        users.findById(principal.getId()).ifPresent(u -> {
            u.setSampleDataOff(off);
            users.save(u);
        });
    }
}
