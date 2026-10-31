package com.rootcause.server.signals;

import com.rootcause.server.catalog.ServiceRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;

/**
 * Signal API (requires a valid Bearer token). Read-only, and only the signals
 * of the signed-in account's own services.
 *
 *   GET /api/signals                    -> my signals
 *   GET /api/signals?limit=8            -> the first 8
 *   GET /api/signals?source=checkout-api -> signals for one service
 */
@RestController
@RequestMapping("/api/signals")
public class SignalController {

    private final SignalRepository repository;
    private final ServiceRepository services;

    public SignalController(SignalRepository repository, ServiceRepository services) {
        this.repository = repository;
        this.services = services;
    }

    @GetMapping
    public List<SignalDto> all(@RequestParam(required = false) String source,
                               @RequestParam(required = false) Integer limit) {
        Set<String> mine = services.ownedIds();
        List<SignalEntity> list = (source == null || source.isBlank())
                ? repository.findAllOrdered()
                : repository.findBySourceOrderByDisplayOrder(source);
        var stream = list.stream().filter(s -> mine.contains(s.getSource()));
        if (limit != null && limit >= 0) {
            stream = stream.limit(limit);
        }
        return stream.map(SignalDto::from).toList();
    }
}
