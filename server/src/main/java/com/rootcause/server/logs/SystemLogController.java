package com.rootcause.server.logs;

import com.rootcause.server.catalog.ServiceRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;

/** The newest log lines across the signed-in account's connected services, for the Logs page. */
@RestController
@RequestMapping("/api/logs")
public class SystemLogController {

    public record SystemLogLine(long id, String time, String serviceId, String level, String message) {
    }

    private static final int LIMIT = 500;

    private final AppLogRepository logs;
    private final ServiceRepository services;

    private final com.rootcause.server.pricing.PlanService plans;

    public SystemLogController(AppLogRepository logs, ServiceRepository services,
                               com.rootcause.server.pricing.PlanService plans) {
        this.logs = logs;
        this.services = services;
        this.plans = plans;
    }

    @GetMapping
    public List<SystemLogLine> latest() {
        plans.requireFullAccess("Logs");
        Set<String> mine = services.ownedIds();
        if (mine.isEmpty()) {
            return List.of();
        }
        return logs.findByServiceIdInOrderByIdDesc(mine, PageRequest.of(0, LIMIT)).stream()
                .map(l -> new SystemLogLine(l.getId(), l.getCreatedAt().toString(), l.getServiceId(), l.getLevel(), l.getMessage()))
                .toList();
    }
}
