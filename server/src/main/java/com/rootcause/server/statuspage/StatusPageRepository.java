package com.rootcause.server.statuspage;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface StatusPageRepository extends JpaRepository<StatusPageEntity, Long> {

    Optional<StatusPageEntity> findByOwnerAndProject(String owner, String project);

    Optional<StatusPageEntity> findBySlug(String slug);

    boolean existsBySlug(String slug);
}
