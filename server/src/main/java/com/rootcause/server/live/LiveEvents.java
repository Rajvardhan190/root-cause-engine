package com.rootcause.server.live;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Tells open browsers "something changed, reload" the moment it happens, so
 * the screen doesn't wait for the next 15-second refresh. It carries no data
 * (the browser reloads through the normal, authenticated API), and changes
 * closer together than one second are merged into a single message.
 */
@Component
public class LiveEvents {

    private static final long MIN_GAP_MS = 1000;
    private static final long TIMEOUT_MS = 30 * 60 * 1000L;

    private final List<SseEmitter> clients = new CopyOnWriteArrayList<>();
    private final AtomicLong lastSent = new AtomicLong(0);

    public SseEmitter register() {
        SseEmitter emitter = new SseEmitter(TIMEOUT_MS);
        clients.add(emitter);
        emitter.onCompletion(() -> clients.remove(emitter));
        emitter.onTimeout(() -> clients.remove(emitter));
        emitter.onError(e -> clients.remove(emitter));
        try {
            emitter.send(SseEmitter.event().name("hello").data("ok"));
        } catch (IOException | IllegalStateException e) {
            clients.remove(emitter);
        }
        return emitter;
    }

    /** Announce a change (throttled). Safe to call from anywhere, even with nobody listening. */
    public void changed() {
        if (clients.isEmpty()) {
            return;
        }
        long now = System.currentTimeMillis();
        long prev = lastSent.get();
        if (now - prev < MIN_GAP_MS || !lastSent.compareAndSet(prev, now)) {
            return;
        }
        send(SseEmitter.event().name("change").data("1"));
    }

    /** Keeps idle connections from being closed by proxies, and drops dead ones. */
    @Scheduled(fixedDelay = 25000, initialDelay = 25000)
    public void heartbeat() {
        send(SseEmitter.event().comment("keep-alive"));
    }

    int clientCount() {
        return clients.size();
    }

    private void send(SseEmitter.SseEventBuilder event) {
        for (SseEmitter c : clients) {
            try {
                c.send(event);
            } catch (IOException | IllegalStateException e) {
                clients.remove(c);
            }
        }
    }
}
