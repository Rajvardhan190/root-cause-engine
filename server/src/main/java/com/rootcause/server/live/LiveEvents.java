package com.rootcause.server.live;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Tells open browsers "something changed, reload" the moment it happens, so
 * the screen doesn't wait for the next 15-second refresh. It carries no data
 * (the browser reloads through the normal, authenticated API), and changes
 * closer together than one second are merged into a single message.
 *
 * Each open connection holds a little server memory, so they are limited:
 * {@link #MAX_PER_USER} per account (opening one more closes that account's
 * oldest, whose page simply falls back to its timed refresh; the shared demo
 * account gets {@link #MAX_PER_DEMO}) and {@link #MAX_TOTAL} in all.
 */
@Component
public class LiveEvents {

    static final int MAX_PER_USER = 3;
    static final int MAX_PER_DEMO = 25;
    static final int MAX_TOTAL = 2000;

    private static final long MIN_GAP_MS = 1000;
    private static final long TIMEOUT_MS = 30 * 60 * 1000L;

    /** Open connections per account, oldest first. */
    private final Map<String, Deque<SseEmitter>> byAccount = new ConcurrentHashMap<>();
    private final AtomicLong lastSent = new AtomicLong(0);

    /** A new live connection for this account (null = anonymous, which is never registered). */
    public synchronized SseEmitter register(String account) {
        SseEmitter emitter = new SseEmitter(TIMEOUT_MS);
        if (account == null || clientCount() >= MAX_TOTAL) {
            // Full (or nobody to tell): close at once; the page keeps working with its timed refresh.
            emitter.complete();
            return emitter;
        }
        Deque<SseEmitter> mine = byAccount.computeIfAbsent(account, k -> new ConcurrentLinkedDeque<>());
        int limit = com.rootcause.server.demo.DemoWorkspace.EMAIL.equals(account) ? MAX_PER_DEMO : MAX_PER_USER;
        while (mine.size() >= limit) {
            SseEmitter oldest = mine.pollFirst();
            if (oldest != null) {
                oldest.complete();
            }
        }
        mine.addLast(emitter);
        Runnable forget = () -> remove(account, emitter);
        emitter.onCompletion(forget);
        emitter.onTimeout(forget);
        emitter.onError(e -> forget.run());
        try {
            emitter.send(SseEmitter.event().name("hello").data("ok"));
        } catch (IOException | IllegalStateException e) {
            remove(account, emitter);
        }
        return emitter;
    }

    /** Announce a change (throttled). Safe to call from anywhere, even with nobody listening. */
    public void changed() {
        if (byAccount.isEmpty()) {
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
        return byAccount.values().stream().mapToInt(Deque::size).sum();
    }

    int clientCount(String account) {
        Deque<SseEmitter> mine = byAccount.get(account);
        return mine == null ? 0 : mine.size();
    }

    private void remove(String account, SseEmitter emitter) {
        Deque<SseEmitter> mine = byAccount.get(account);
        if (mine != null) {
            mine.remove(emitter);
            if (mine.isEmpty()) {
                byAccount.remove(account, mine);
            }
        }
    }

    private void send(SseEmitter.SseEventBuilder event) {
        byAccount.forEach((account, emitters) -> {
            for (SseEmitter c : emitters) {
                try {
                    c.send(event);
                } catch (IOException | IllegalStateException e) {
                    remove(account, c);
                }
            }
        });
    }
}
