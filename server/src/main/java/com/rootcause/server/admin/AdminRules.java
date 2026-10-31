package com.rootcause.server.admin;

import com.rootcause.server.user.Role;

/**
 * The safety rules for admin actions on user accounts. Each method returns
 * {@code null} when the action is allowed, or a plain-English reason why not.
 * They exist so an admin can never lock everyone (including themselves) out.
 */
public final class AdminRules {

    private AdminRules() {
    }

    public static String roleChangeProblem(boolean targetIsSelf, boolean targetIsMainAdmin,
                                           Role current, Role requested, long adminCount) {
        if (current == requested) {
            return "That user already has that role.";
        }
        if (targetIsSelf) {
            return "You can't change your own role.";
        }
        if (targetIsMainAdmin) {
            return "The main admin account's role can't be changed.";
        }
        if (current == Role.ADMIN && requested == Role.USER && adminCount <= 1) {
            return "There must always be at least one admin.";
        }
        return null;
    }

    public static String deleteProblem(boolean targetIsSelf, boolean targetIsMainAdmin,
                                       Role role, long adminCount) {
        if (targetIsSelf) {
            return "You can't delete your own account.";
        }
        if (targetIsMainAdmin) {
            return "The main admin account can't be deleted.";
        }
        if (role == Role.ADMIN && adminCount <= 1) {
            return "There must always be at least one admin.";
        }
        return null;
    }
}
