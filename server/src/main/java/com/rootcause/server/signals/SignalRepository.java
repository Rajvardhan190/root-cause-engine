package com.rootcause.server.signals;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface SignalRepository extends JpaRepository<SignalEntity, String> {

    /** All signals in the original fixture order. */
    @Query("select s from SignalEntity s order by s.displayOrder")
    List<SignalEntity> findAllOrdered();

    /** Lowest display order in use (0 when empty); new signals go below it so they appear first. */
    @Query("select coalesce(min(s.displayOrder), 0) from SignalEntity s")
    int minDisplayOrder();

    /** Signals for one service, in the same stable order. */
    List<SignalEntity> findBySourceOrderByDisplayOrder(String source);
}
