package com.rootcause.server.admin;

import com.rootcause.server.user.Role;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/** The safety rules that stop an admin from locking everyone out. */
class AdminRulesTest {

    @Test
    void promotingAnOrdinaryUserIsAllowed() {
        assertNull(AdminRules.roleChangeProblem(false, false, Role.USER, Role.ADMIN, 1));
    }

    @Test
    void demotingAnotherAdminIsAllowedWhenThereAreOthers() {
        assertNull(AdminRules.roleChangeProblem(false, false, Role.ADMIN, Role.USER, 2));
    }

    @Test
    void youCannotChangeYourOwnRole() {
        assertEquals("You can't change your own role.",
                AdminRules.roleChangeProblem(true, false, Role.ADMIN, Role.USER, 3));
    }

    @Test
    void theMainAdminRoleCannotBeChanged() {
        assertEquals("The main admin account's role can't be changed.",
                AdminRules.roleChangeProblem(false, true, Role.ADMIN, Role.USER, 3));
    }

    @Test
    void theLastAdminCannotBeDemoted() {
        assertEquals("There must always be at least one admin.",
                AdminRules.roleChangeProblem(false, false, Role.ADMIN, Role.USER, 1));
    }

    @Test
    void settingTheSameRoleIsRejected() {
        assertEquals("That user already has that role.",
                AdminRules.roleChangeProblem(false, false, Role.USER, Role.USER, 2));
    }

    @Test
    void deletingAnOrdinaryUserIsAllowed() {
        assertNull(AdminRules.deleteProblem(false, false, Role.USER, 1));
    }

    @Test
    void youCannotDeleteYourself() {
        assertEquals("You can't delete your own account.", AdminRules.deleteProblem(true, false, Role.ADMIN, 5));
    }

    @Test
    void theMainAdminCannotBeDeleted() {
        assertEquals("The main admin account can't be deleted.", AdminRules.deleteProblem(false, true, Role.ADMIN, 5));
    }

    @Test
    void theLastAdminCannotBeDeleted() {
        assertEquals("There must always be at least one admin.", AdminRules.deleteProblem(false, false, Role.ADMIN, 1));
    }

    @Test
    void anAdminCanBeDeletedWhenThereAreOthers() {
        assertNull(AdminRules.deleteProblem(false, false, Role.ADMIN, 2));
    }
}
