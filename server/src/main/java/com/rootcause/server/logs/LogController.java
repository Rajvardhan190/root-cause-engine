package com.rootcause.server.logs;

import com.rootcause.server.catalog.ServiceRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Reads the log lines an app reported, newest first. */
@RestController
@RequestMapping("/api/services/{id}/logs")
public class LogController {

    public record LogLine(long id, String time, String level, String message) {
    }

    private static final Set<String> LEVELS = Set.of("debug", "info", "warn", "error");

    private final AppLogRepository logs;
    private final ServiceRepository services;

    private final com.rootcause.server.pricing.PlanService plans;

    public LogController(AppLogRepository logs, ServiceRepository services,
                         com.rootcause.server.pricing.PlanService plans) {
        this.logs = logs;
        this.services = services;
        this.plans = plans;
    }

    /** {@code level=error} shows errors only; {@code level=warn} shows warnings and errors. */
    @GetMapping
    public ResponseEntity<List<LogLine>> list(@PathVariable String id,
                                              @RequestParam(required = false) String level,
                                              @RequestParam(defaultValue = "100") int limit) {
        if (!services.ownsService(id)) {
            return ResponseEntity.notFound().build();
        }
        plans.requireFullAccess("Logs");
        PageRequest page = PageRequest.of(0, Math.max(1, Math.min(limit, 200)));
        String l = level == null ? "" : level.trim().toLowerCase(Locale.ROOT);
        List<AppLogEntity> rows;
        if (l.equals("error")) {
            rows = logs.findByServiceIdAndLevelInOrderByIdDesc(id, List.of("error"), page);
        } else if (l.equals("warn")) {
            rows = logs.findByServiceIdAndLevelInOrderByIdDesc(id, List.of("warn", "error"), page);
        } else if (LEVELS.contains(l) && l.equals("info")) {
            rows = logs.findByServiceIdAndLevelInOrderByIdDesc(id, List.of("info", "warn", "error"), page);
        } else {
            rows = logs.findByServiceIdOrderByIdDesc(id, page);
        }
        return ResponseEntity.ok(rows.stream()
                .map(r -> new LogLine(r.getId(), r.getCreatedAt().toString(), r.getLevel(), r.getMessage()))
                .toList());
    }
}
