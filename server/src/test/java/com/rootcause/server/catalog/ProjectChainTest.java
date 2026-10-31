package com.rootcause.server.catalog;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Checks how a project's parts are linked into a chain. */
class ProjectChainTest {

    private static ProjectChain.RolePair pair(String from, String to) {
        return new ProjectChain.RolePair(from, to);
    }

    @Test
    void fullWebsiteIsLinkedFrontendToBackendToDatabaseAndServer() {
        List<ProjectChain.RolePair> links =
                ProjectChain.links(Set.of("frontend", "backend", "server", "database"));

        assertEquals(3, links.size());
        assertTrue(links.contains(pair("frontend", "backend")));
        assertTrue(links.contains(pair("backend", "database")));
        assertTrue(links.contains(pair("backend", "server")));
    }

    @Test
    void aLonePartHasNoLinks() {
        assertTrue(ProjectChain.links(Set.of("frontend")).isEmpty());
        assertTrue(ProjectChain.links(Set.of("app")).isEmpty());
    }

    @Test
    void withoutABackendTheFrontLinksToTheDatabase() {
        assertEquals(List.of(pair("frontend", "database")), ProjectChain.links(Set.of("frontend", "database")));
    }

    @Test
    void withoutABackendOrDatabaseTheFrontLinksToTheServer() {
        assertEquals(List.of(pair("frontend", "server")), ProjectChain.links(Set.of("frontend", "server")));
    }

    @Test
    void anAppProjectStartsAtTheApp() {
        List<ProjectChain.RolePair> links = ProjectChain.links(Set.of("app", "backend", "database"));

        assertEquals(2, links.size());
        assertTrue(links.contains(pair("app", "backend")));
        assertTrue(links.contains(pair("backend", "database")));
    }

    @Test
    void withoutAFrontPartTheBackendStillLinksDownward() {
        List<ProjectChain.RolePair> links = ProjectChain.links(Set.of("backend", "database"));
        assertEquals(List.of(pair("backend", "database")), links);
    }

    @Test
    void theDatabaseAndServerNeverDependOnTheFront() {
        for (ProjectChain.RolePair p : ProjectChain.links(Set.of("frontend", "backend", "server", "database"))) {
            assertTrue(!p.to().equals("frontend") && !p.to().equals("app"));
        }
    }
}
