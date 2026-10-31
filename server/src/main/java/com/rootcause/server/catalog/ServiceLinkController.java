package com.rootcause.server.catalog;

import com.rootcause.server.web.ApiError;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * The "depends on" chain between services (requires a valid Bearer token).
 *
 *   GET    /api/service-links               -> every link
 *   POST   /api/service-links {from, to}    -> "from depends on to" (no loops, no duplicates)
 *   DELETE /api/service-links?from=&amp;to=     -> remove one link
 */
@RestController
@RequestMapping("/api/service-links")
public class ServiceLinkController {

    public record LinkDto(String from, String to) {
    }

    public record LinkRequest(@NotBlank String from, @NotBlank String to) {
    }

    private final ServiceLinkRepository links;
    private final ServiceRepository services;

    public ServiceLinkController(ServiceLinkRepository links, ServiceRepository services) {
        this.links = links;
        this.services = services;
    }

    @GetMapping
    public List<LinkDto> all() {
        java.util.Set<String> mine = services.ownedIds();
        return links.findAll().stream()
                .filter(l -> mine.contains(l.getFromServiceId()) && mine.contains(l.getToServiceId()))
                .map(l -> new LinkDto(l.getFromServiceId(), l.getToServiceId()))
                .toList();
    }

    @PostMapping
    public ResponseEntity<?> add(@Valid @RequestBody LinkRequest request) {
        String from = request.from().trim();
        String to = request.to().trim();

        if (from.equals(to)) {
            return error(HttpStatus.BAD_REQUEST, "A service can't depend on itself.");
        }
        if (!services.ownsService(from) || !services.ownsService(to)) {
            return error(HttpStatus.NOT_FOUND, "One of those services no longer exists.");
        }
        if (links.existsByFromServiceIdAndToServiceId(from, to)) {
            return error(HttpStatus.CONFLICT, "That connection already exists.");
        }

        Map<String, List<String>> dependsOn = new HashMap<>();
        for (ServiceLinkEntity l : links.findAll()) {
            dependsOn.computeIfAbsent(l.getFromServiceId(), k -> new ArrayList<>()).add(l.getToServiceId());
        }
        if (LinkRules.wouldCreateCycle(from, to, dependsOn)) {
            return error(HttpStatus.BAD_REQUEST,
                    "That would create a loop: the other service already depends on this one.");
        }

        links.save(new ServiceLinkEntity(from, to));
        return ResponseEntity.status(HttpStatus.CREATED).body(new LinkDto(from, to));
    }

    @DeleteMapping
    public ResponseEntity<Void> remove(@RequestParam String from, @RequestParam String to) {
        Optional<ServiceLinkEntity> found = links.findByFromServiceIdAndToServiceId(from, to);
        if (found.isEmpty() || !services.ownsService(from)) {
            return ResponseEntity.notFound().build();
        }
        links.delete(found.get());
        return ResponseEntity.noContent().build();
    }

    private static ResponseEntity<ApiError> error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(new ApiError("invalid_link", message));
    }
}
