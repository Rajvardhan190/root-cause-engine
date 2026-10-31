package com.rootcause.server.catalog;

/**
 * Builds new, blank "unknown" services. Shared by the single-monitor creation
 * in ServiceController and the website/app project creation in ProjectService,
 * so both produce services that look exactly the same.
 */
public final class ServiceFactory {

    private ServiceFactory() {
    }

    /** A blank service with a readable, unique id made from the name, ready to be filled in. */
    public static ServiceEntity newBlank(ServiceRepository repository, String name) {
        ServiceEntity e = new ServiceEntity();
        e.setId(uniqueId(repository, name));
        e.setName(name.trim());
        // The signed-in account that creates it owns it.
        e.setOwner(com.rootcause.server.security.Tenancy.currentOwner());
        e.setCategory("compute");
        e.setStatus("unknown");
        e.setUptimePct30d(0);
        e.setLatencyMs(0);
        e.setLatencyP95Ms(0);
        e.setErrorRatePct(0);
        e.setRequestsPerSec(0);
        e.setLastIncidentAt(null);
        e.setRecentActivityJson("[]");
        e.setDisplayOrder((int) repository.count() + 1000);
        e.setCheckCount(0);
        e.setUpCount(0);
        return e;
    }

    /** Longest readable id (before a "-2" style suffix). */
    public static final int MAX_ID_LENGTH = 60;

    /** "My Site" -> "my-site": lower-case letters, digits and single dashes, never empty. */
    static String slug(String name) {
        // Locale.ROOT: on a Turkish computer "I".toLowerCase() would give a dotless ı and break ids.
        String base = name.trim().toLowerCase(java.util.Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        if (base.length() > MAX_ID_LENGTH) {
            base = base.substring(0, MAX_ID_LENGTH).replaceAll("-+$", "");
        }
        return base.isBlank() ? "site" : base;
    }

    /** "My Site" -> "my-site", with "-2", "-3" ... added until nothing else uses it. */
    public static String uniqueId(ServiceRepository repository, String name) {
        String base = slug(name);
        String id = base;
        int i = 2;
        while (repository.existsById(id)) {
            id = base + "-" + i++;
        }
        return id;
    }
}
