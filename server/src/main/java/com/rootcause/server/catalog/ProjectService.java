package com.rootcause.server.catalog;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Creates a customer's whole website or app setup in one go: one service for
 * each part they filled in (website or app, backend, server, database), a
 * first real check of every part we can check, and the "depends on" chain
 * between them (see {@link ProjectChain}). Everything is saved together or not
 * at all.
 */
@Service
public class ProjectService {

    /** The customer's input was not usable; the message is meant to be shown to them. */
    public static class InvalidProjectException extends RuntimeException {
        public InvalidProjectException(String message) {
            super(message);
        }
    }

    /** One part of the project, after its input has been checked and cleaned up. */
    private record Part(String role, String name, String type, String target, String description) {
    }

    private static final int MAX_NAME_LENGTH = 60;

    private final ServiceRepository services;
    private final ServiceLinkRepository links;
    private final MonitorService monitorService;
    private final ObjectMapper mapper;
    private final TransactionTemplate transaction;

    /** Plan limits (how many services the account may have); null in tests that build this by hand. */
    private final com.rootcause.server.pricing.PlanService plans;

    public ProjectService(ServiceRepository services, ServiceLinkRepository links, MonitorService monitorService,
                          ObjectMapper mapper, PlatformTransactionManager transactionManager) {
        this(services, links, monitorService, mapper, transactionManager, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public ProjectService(ServiceRepository services, ServiceLinkRepository links, MonitorService monitorService,
                          ObjectMapper mapper, PlatformTransactionManager transactionManager,
                          com.rootcause.server.pricing.PlanService plans) {
        this.plans = plans;
        this.services = services;
        this.links = links;
        this.monitorService = monitorService;
        this.mapper = mapper;
        this.transaction = new TransactionTemplate(transactionManager);
    }

    public ProjectResult create(ProjectRequest request) {
        String project = request.name().trim();
        List<Part> parts = plan(request);
        refuseBlocked(parts);
        if (plans != null) {
            plans.requireRoomForServices(parts.size());
        }
        // Project names are unique, so a project's parts and its status page never get mixed up.
        // Project names are unique per account, so your own project and its status page never get mixed up.
        if (!services.findOwnedProject(project).isEmpty()) {
            throw new InvalidProjectException("You already have a project called \"" + project
                    + "\". Use \"Add a part\" on it, or pick another name.");
        }
        // The slow part (network) happens first, outside the database transaction.
        Map<String, MonitorService.Probe> probes = probeAll(parts);
        return transaction.execute(status -> persist(project, parts, probes));
    }

    // ------------------------------------------------------------------
    // Adding one more part to an existing project
    // ------------------------------------------------------------------

    private static final Map<String, String> PART_LABEL = Map.of(
            "frontend", "Website", "backend", "Backend", "server", "Server", "database", "Database");

    /**
     * Add one part (website, backend, server or database) to a project that
     * already exists. The part is checked for real and linked into the chain
     * with the same rules as when a project is created. A project can have
     * only one part of each kind.
     */
    public ProjectResult addPart(String project, ProjectPartRequest request) {
        List<ServiceEntity> existing = services.findOwnedProject(project);
        if (existing.isEmpty()) {
            throw new InvalidProjectException("That project doesn't exist.");
        }

        String role = request.role().trim().toLowerCase(java.util.Locale.ROOT);
        if (!PART_LABEL.containsKey(role)) {
            throw new InvalidProjectException("Choose website, backend, server or database.");
        }
        boolean hasTop = existing.stream().anyMatch(s -> "frontend".equals(s.getRole()) || "app".equals(s.getRole()));
        if (role.equals("frontend") && hasTop) {
            throw new InvalidProjectException("This project already has a website or app.");
        }
        if (existing.stream().anyMatch(s -> role.equals(s.getRole()))) {
            throw new InvalidProjectException("This project already has a " + PART_LABEL.get(role) + ".");
        }

        String label = PART_LABEL.get(role);
        String partName = project + " " + label;
        Part part = switch (role) {
            case "frontend", "backend" -> {
                if (!filled(request.address())) {
                    throw new InvalidProjectException(label + ": enter the address.");
                }
                yield webPart(role, partName, label, request.address());
            }
            case "server" -> {
                if (!filled(request.address())) {
                    throw new InvalidProjectException("Server: enter the address and port.");
                }
                yield portPart(role, partName, label, request.address());
            }
            default -> {
                if (!filled(request.dbHost()) || !filled(request.dbPort())) {
                    throw new InvalidProjectException("Database: enter both the host and the port.");
                }
                String dbLabel = filled(request.dbType()) ? truncate(request.dbType().trim(), 40) : "Database";
                yield portPart(role, partName, dbLabel,
                        request.dbHost().trim() + ":" + request.dbPort().trim());
            }
        };

        refuseBlocked(List.of(part));
        if (plans != null) {
            plans.requireRoomForServices(1);
        }
        Map<String, MonitorService.Probe> probes = probeAll(List.of(part));
        return transaction.execute(status -> persistAddedPart(project, part, probes.get(role)));
    }

    private ProjectResult persistAddedPart(String project, Part part, MonitorService.Probe probe) {
        ServiceEntity e = ServiceFactory.newBlank(services, part.name());
        e.setDescription(part.description());
        e.setProject(project);
        e.setRole(part.role());
        e.setHealthCheckUrl(part.target());
        e.setCheckType(part.type());
        monitorService.applyResult(e, probe);
        services.save(e);

        Map<String, ServiceEntity> byRole = new LinkedHashMap<>();
        for (ServiceEntity s : services.findOwnedProject(project)) {
            if (s.getRole() != null) {
                byRole.put(s.getRole(), s);
            }
        }

        // A backend now sits in the middle: the front part no longer reaches the
        // database or server directly.
        if (part.role().equals("backend")) {
            ServiceEntity top = byRole.containsKey("frontend") ? byRole.get("frontend") : byRole.get("app");
            if (top != null) {
                for (String lower : List.of("database", "server")) {
                    if (byRole.containsKey(lower)) {
                        links.findByFromServiceIdAndToServiceId(top.getId(), byRole.get(lower).getId())
                                .ifPresent(links::delete);
                    }
                }
            }
        }

        for (ProjectChain.RolePair pair : ProjectChain.links(byRole.keySet())) {
            String from = byRole.get(pair.from()).getId();
            String to = byRole.get(pair.to()).getId();
            if (!links.existsByFromServiceIdAndToServiceId(from, to)) {
                links.save(new ServiceLinkEntity(from, to));
            }
        }

        List<ServiceLinkController.LinkDto> linkDtos = new ArrayList<>();
        for (ServiceEntity s : byRole.values()) {
            for (ServiceLinkEntity l : links.findAll()) {
                if (l.getFromServiceId().equals(s.getId())) {
                    linkDtos.add(new ServiceLinkController.LinkDto(l.getFromServiceId(), l.getToServiceId()));
                }
            }
        }
        return new ProjectResult(List.of(ServiceDto.from(e, mapper, List.of())), linkDtos, null, null);
    }

    // ------------------------------------------------------------------
    // 1. Check and clean up what the customer typed
    // ------------------------------------------------------------------

    private List<Part> plan(ProjectRequest r) {
        String kind = r.kind().trim().toLowerCase(java.util.Locale.ROOT);
        if (!kind.equals("website") && !kind.equals("app")) {
            throw new InvalidProjectException("Choose website or app.");
        }
        String name = r.name().trim();
        if (name.isEmpty()) {
            throw new InvalidProjectException("Give the project a name.");
        }
        if (name.length() > MAX_NAME_LENGTH) {
            throw new InvalidProjectException("The name is too long (" + MAX_NAME_LENGTH + " characters at most).");
        }

        List<Part> parts = new ArrayList<>();

        if (kind.equals("website")) {
            if (filled(r.frontendUrl())) {
                parts.add(webPart("frontend", name + " Website", "Website", r.frontendUrl()));
            }
        } else {
            parts.add(new Part("app", name + " App", "PUSH", null,
                    "Connected app — reports its own data via an API key"));
        }

        if (filled(r.backendUrl())) {
            parts.add(webPart("backend", name + " Backend", "Backend", r.backendUrl()));
        }
        if (filled(r.serverAddress())) {
            parts.add(portPart("server", name + " Server", "Server", r.serverAddress()));
        }

        boolean hasHost = filled(r.dbHost());
        boolean hasPort = filled(r.dbPort());
        if (hasHost || hasPort) {
            if (!(hasHost && hasPort)) {
                throw new InvalidProjectException("Database: enter both the host and the port.");
            }
            String label = filled(r.dbType()) ? truncate(r.dbType().trim(), 40) : "Database";
            parts.add(portPart("database", name + " Database", label, r.dbHost().trim() + ":" + r.dbPort().trim()));
        }

        if (parts.isEmpty()) {
            throw new InvalidProjectException("Fill in at least one part (for example the website address).");
        }
        return parts;
    }

    /** Refuses addresses this server may not check (see TargetPolicy). */
    private void refuseBlocked(List<Part> parts) {
        for (Part p : parts) {
            if (p.target() != null) {
                String blocked = monitorService.targetProblem(p.target());
                if (blocked != null) {
                    throw new InvalidProjectException(PART_NAME.getOrDefault(p.role(), "Part") + ": " + blocked);
                }
            }
        }
    }

    private static final Map<String, String> PART_NAME = Map.of(
            "frontend", "Website", "app", "App", "backend", "Backend", "server", "Server", "database", "Database");

    private static Part webPart(String role, String partName, String label, String raw) {
        try {
            String target = MonitorTarget.normalizeTarget("HTTP", raw);
            return new Part(role, partName, "HTTP", target, label + " — " + target);
        } catch (IllegalArgumentException ex) {
            throw new InvalidProjectException(label + ": " + ex.getMessage());
        }
    }

    private static Part portPart(String role, String partName, String label, String raw) {
        try {
            String target = MonitorTarget.normalizeTarget("TCP", raw);
            return new Part(role, partName, "TCP", target, label + " at " + target.replaceFirst("^tcp://", ""));
        } catch (IllegalArgumentException ex) {
            throw new InvalidProjectException(label + ": " + ex.getMessage());
        }
    }

    private static boolean filled(String s) {
        return s != null && !s.isBlank();
    }

    private static String truncate(String s, int max) {
        return com.rootcause.server.web.Text.cut(s, max);
    }

    // ------------------------------------------------------------------
    // 2. First real check of every part we can check, all at once
    // ------------------------------------------------------------------

    private Map<String, MonitorService.Probe> probeAll(List<Part> parts) {
        List<Part> checkable = parts.stream().filter(p -> !p.type().equals("PUSH")).toList();
        Map<String, MonitorService.Probe> results = new LinkedHashMap<>();
        if (checkable.isEmpty()) {
            return results;
        }

        ExecutorService pool = Executors.newFixedThreadPool(checkable.size());
        try {
            Map<String, CompletableFuture<MonitorService.Probe>> futures = new LinkedHashMap<>();
            for (Part p : checkable) {
                futures.put(p.role(), CompletableFuture.supplyAsync(() -> monitorService.probe(p.type(), p.target()), pool));
            }
            futures.forEach((role, future) -> results.put(role, future.join()));
        } finally {
            pool.shutdown();
        }
        return results;
    }

    // ------------------------------------------------------------------
    // 3. Save the services and the chain between them
    // ------------------------------------------------------------------

    private ProjectResult persist(String project, List<Part> parts, Map<String, MonitorService.Probe> probes) {
        Map<String, ServiceEntity> byRole = new LinkedHashMap<>();
        String appServiceId = null;
        String appKey = null;

        for (Part p : parts) {
            ServiceEntity e = ServiceFactory.newBlank(services, p.name());
            e.setDescription(p.description());
            e.setProject(project);
            e.setRole(p.role());

            if (p.type().equals("PUSH")) {
                appKey = IngestKeys.generate();
                e.setIngestKeyHash(IngestKeys.hash(appKey));
                appServiceId = e.getId();
            } else {
                e.setHealthCheckUrl(p.target());
                e.setCheckType(p.type());
                monitorService.applyResult(e, probes.get(p.role()));
            }
            services.save(e);
            byRole.put(p.role(), e);
        }

        List<ServiceLinkController.LinkDto> linkDtos = new ArrayList<>();
        for (ProjectChain.RolePair pair : ProjectChain.links(byRole.keySet())) {
            String from = byRole.get(pair.from()).getId();
            String to = byRole.get(pair.to()).getId();
            links.save(new ServiceLinkEntity(from, to));
            linkDtos.add(new ServiceLinkController.LinkDto(from, to));
        }

        List<ServiceDto> dtos = byRole.values().stream()
                .map(e -> ServiceDto.from(e, mapper, List.of()))
                .toList();
        return new ProjectResult(dtos, linkDtos, appServiceId, appKey);
    }
}
