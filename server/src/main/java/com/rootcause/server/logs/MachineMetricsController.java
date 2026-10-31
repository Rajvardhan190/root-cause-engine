package com.rootcause.server.logs;

import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;

/**
 * CPU / memory / disk readings for the Metrics page. Without a service id it
 * picks the machine that reported most recently.
 */
@RestController
@RequestMapping("/api/metrics/machine")
public class MachineMetricsController {

    public record Sample(String at, Double cpu, Double memory, Double disk) {
    }

    /** {@code serviceId} is null when no machine has ever reported. */
    public record MachineMetrics(String serviceId, String serviceName, List<Sample> samples) {
    }

    private final ServiceRepository services;
    private final MachineSampleRepository samples;
    private final com.rootcause.server.pricing.PlanService plans;

    public MachineMetricsController(ServiceRepository services, MachineSampleRepository samples,
                                   com.rootcause.server.pricing.PlanService plans) {
        this.services = services;
        this.samples = samples;
        this.plans = plans;
    }

    @GetMapping
    public MachineMetrics get(@RequestParam(required = false) String service,
                              @RequestParam(defaultValue = "30") int minutes) {
        // Computer metrics are Pro; on Free the Overview simply shows "no computer connected".
        if (!plans.hasFullAccess(com.rootcause.server.security.Tenancy.currentOwner())) {
            return new MachineMetrics(null, null, List.of());
        }
        ServiceEntity target = service != null && !service.isBlank()
                ? services.findOwned(service).filter(s -> s.getMetricsAt() != null).orElse(null)
                : services.findAllOwned().stream()
                        .filter(s -> s.getMetricsAt() != null)
                        .max(Comparator.comparing(ServiceEntity::getMetricsAt))
                        .orElse(null);
        if (target == null) {
            return new MachineMetrics(null, null, List.of());
        }
        Instant since = Instant.now().minus(Math.max(5, Math.min(minutes, 1440)), ChronoUnit.MINUTES);
        List<Sample> out = samples.findByServiceIdAndSampledAtAfterOrderBySampledAtAsc(target.getId(), since).stream()
                .map(s -> new Sample(s.getSampledAt().toString(), s.getCpu(), s.getMemory(), s.getDisk()))
                .toList();
        return new MachineMetrics(target.getId(), target.getName(), out);
    }
}
