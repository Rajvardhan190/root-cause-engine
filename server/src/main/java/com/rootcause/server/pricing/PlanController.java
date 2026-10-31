package com.rootcause.server.pricing;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Public plan list for the Pricing page (no login needed — it is a marketing
 * page). Read-only.
 *
 *   GET /api/plans -> all plans in display order
 */
@RestController
@RequestMapping("/api/plans")
public class PlanController {

    private final PlanRepository repository;

    public PlanController(PlanRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<PlanDto> all() {
        return repository.findAllByOrderByDisplayOrder().stream().map(PlanDto::from).toList();
    }
}
