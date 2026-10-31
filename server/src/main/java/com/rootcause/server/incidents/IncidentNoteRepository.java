package com.rootcause.server.incidents;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface IncidentNoteRepository extends JpaRepository<IncidentNoteEntity, Long> {

    List<IncidentNoteEntity> findByIncidentIdOrderByIdAsc(String incidentId);
}
