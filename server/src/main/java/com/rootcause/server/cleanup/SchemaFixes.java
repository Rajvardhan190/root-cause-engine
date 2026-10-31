package com.rootcause.server.cleanup;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Small database changes that Hibernate's automatic update can't make by
 * itself. Each one is safe to run on every start: it does nothing once done.
 *
 *  1. Project names used to be unique across ALL accounts, so a second person
 *     couldn't call a project "google" if anyone else already had. They are
 *     now unique per account: the old one-column rule on status_pages.project
 *     is removed (the new rule is on owner + project).
 *  2. Status pages made before that get their owner filled in from their project.
 */
@Component
@Order(2) // after OwnershipMigrator, so every service already has its owner
public class SchemaFixes implements CommandLineRunner {

    private static final Logger LOG = LoggerFactory.getLogger(SchemaFixes.class);

    private final JdbcTemplate jdbc;

    public SchemaFixes(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void run(String... args) {
        try {
            List<String> oldRules = jdbc.queryForList(
                    "select c.conname from pg_constraint c join pg_class t on c.conrelid = t.oid "
                            + "where t.relname = 'status_pages' and c.contype = 'u' and array_length(c.conkey, 1) = 1 "
                            + "and c.conkey[1] = (select a.attnum from pg_attribute a "
                            + "where a.attrelid = t.oid and a.attname = 'project')",
                    String.class);
            for (String name : oldRules) {
                jdbc.execute("alter table status_pages drop constraint if exists \"" + name.replace("\"", "") + "\"");
                LOG.info("Project names are now unique per account (removed old rule {}).", name);
            }
            jdbc.update("update status_pages p set owner = (select s.owner from services s "
                    + "where s.project = p.project and s.owner is not null order by s.id limit 1) where p.owner is null");
        } catch (RuntimeException e) {
            // Not PostgreSQL, or already done in an unexpected way: the app still works.
            LOG.warn("Schema fix skipped: {}", e.getMessage());
        }
    }
}
