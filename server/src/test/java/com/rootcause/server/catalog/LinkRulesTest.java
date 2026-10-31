package com.rootcause.server.catalog;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Checks the "no loops" rule for the dependency chain. */
class LinkRulesTest {

    // web -> api -> db
    private final Map<String, List<String>> chain = Map.of(
            "web", List.of("api"),
            "api", List.of("db"));

    @Test
    void aServiceCannotDependOnItself() {
        assertTrue(LinkRules.wouldCreateCycle("web", "web", Map.of()));
    }

    @Test
    void reversingAnExistingLinkIsALoop() {
        assertTrue(LinkRules.wouldCreateCycle("api", "web", chain));
    }

    @Test
    void closingTheChainBackOnItselfIsALoop() {
        assertTrue(LinkRules.wouldCreateCycle("db", "web", chain));
    }

    @Test
    void aShortcutDownTheChainIsFine() {
        assertFalse(LinkRules.wouldCreateCycle("web", "db", chain));
    }

    @Test
    void anUnrelatedServiceIsFine() {
        assertFalse(LinkRules.wouldCreateCycle("worker", "db", chain));
        assertFalse(LinkRules.wouldCreateCycle("db", "worker", chain));
    }

    @Test
    void anEmptyChainAllowsAnyLink() {
        assertFalse(LinkRules.wouldCreateCycle("a", "b", Map.of()));
    }
}
