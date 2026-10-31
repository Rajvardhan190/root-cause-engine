package com.rootcause.server.catalog;

import com.rootcause.server.security.Tenancy;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/** Data access for {@link ServiceEntity}. */
public interface ServiceRepository extends JpaRepository<ServiceEntity, String> {

    /** All services in their original catalog order (every account; for timers and the admin console). */
    default List<ServiceEntity> findAllOrdered() {
        return findAll(Sort.by(Sort.Direction.ASC, "displayOrder"));
    }

    /** The real, monitored services (those with a health-check URL set). */
    List<ServiceEntity> findByHealthCheckUrlIsNotNull();

    /** The service an incoming API key belongs to (lookup is by the key's hash). */
    Optional<ServiceEntity> findByIngestKeyHash(String ingestKeyHash);

    /** The parts of one project. */
    List<ServiceEntity> findByProject(String project);

    /** Every service an app has been connected to. */
    List<ServiceEntity> findByIngestKeyHashIsNotNull();

    List<ServiceEntity> findByOwnerOrderByDisplayOrderAsc(String owner);

    /** Every sample-data service (the made-up Acme Shop of each account). */
    List<ServiceEntity> findBySampleTrue();

    /** One account's project (project names are unique per account, not across accounts). */
    List<ServiceEntity> findByOwnerAndProject(String owner, String project);

    @Transactional
    @Modifying
    @Query("update ServiceEntity s set s.owner = :owner where s.owner is null")
    int claimUnowned(@Param("owner") String owner);

    // ---- the signed-in account's own services ----

    /** The signed-in account's services, in catalog order. */
    default List<ServiceEntity> findAllOwned() {
        String owner = Tenancy.currentOwner();
        return owner == null ? List.of() : findByOwnerOrderByDisplayOrderAsc(owner);
    }

    /** One service, only if the signed-in account owns it (otherwise it looks like it doesn't exist). */
    default Optional<ServiceEntity> findOwned(String id) {
        return id == null ? Optional.empty() : findById(id).filter(s -> Tenancy.isCurrent(s.getOwner()));
    }

    default boolean ownsService(String id) {
        return findOwned(id).isPresent();
    }

    /** Ids of the signed-in account's services. */
    default Set<String> ownedIds() {
        return findAllOwned().stream().map(ServiceEntity::getId).collect(Collectors.toSet());
    }

    /** The parts of one project, only if they belong to the signed-in account. */
    default List<ServiceEntity> findOwnedProject(String project) {
        String owner = Tenancy.currentOwner();
        return owner == null || project == null ? List.of() : findByOwnerAndProject(owner, project);
    }
}
