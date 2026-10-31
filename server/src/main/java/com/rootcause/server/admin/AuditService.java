package com.rootcause.server.admin;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Writes admin actions to the audit log. */
@Service
public class AuditService {

    private final AuditLogRepository repository;

    public AuditService(AuditLogRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void record(String actor, String action, String target, String detail) {
        repository.save(new AuditLogEntity(
                actor == null ? "unknown" : actor,
                action,
                truncate(target, 255),
                truncate(detail, 500)));
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }
}
