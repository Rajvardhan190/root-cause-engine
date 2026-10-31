package com.rootcause.server.pricing;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PlanRepository extends JpaRepository<PlanEntity, String> {

    List<PlanEntity> findAllByOrderByDisplayOrder();
}
