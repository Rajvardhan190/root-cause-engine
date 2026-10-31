package com.rootcause.server.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

/**
 * Data access for {@link User}. Spring Data JPA generates the implementation
 * at runtime from the method names.
 */
public interface UserRepository extends JpaRepository<User, UUID> {

    /** Look up by the normalized (lower-cased, trimmed) email. */
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /** How many accounts have this role (used to keep at least one admin). */
    long countByRole(Role role);

    /** Look up the account currently holding this password-reset token. */
    Optional<User> findByResetToken(String resetToken);
}
