package com.rootcause.server.live;

import com.rootcause.server.user.User;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** GET /api/events: a stream of "change" messages for signed-in users (a few per account, see LiveEvents). */
@RestController
@RequestMapping("/api/events")
public class EventsController {

    private final LiveEvents events;

    public EventsController(LiveEvents events) {
        this.events = events;
    }

    @GetMapping(produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@AuthenticationPrincipal User user) {
        return events.register(user == null ? null : user.getEmail().toLowerCase(java.util.Locale.ROOT));
    }
}
