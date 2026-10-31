/**
 * Live "something changed" messages from the backend (GET /api/events, a
 * server-sent-events stream). The browser's EventSource can't send the login
 * token in a header, so this reads the stream with fetch instead. One shared
 * connection serves every listener: it opens with the first and closes with
 * the last, and reconnects by itself after a drop. If the stream can't be
 * opened at all, pages simply keep their normal timed refresh.
 */

type Listener = () => void;

const listeners = new Set<Listener>();
let controller: AbortController | null = null;
let retryTimer: number | undefined;

/** When the last "change" message arrived (0 = never). */
let lastChangeAt = 0;

function notify() {
  lastChangeAt = Date.now();
  listeners.forEach((l) => l());
}

/**
 * True when live messages arrived within the last `ms` milliseconds. Pages use
 * this to skip their own timed refresh while live updates are already flowing,
 * so the same data isn't loaded twice.
 */
export function liveRecently(ms: number): boolean {
  return Date.now() - lastChangeAt < ms;
}

async function connect(signal: AbortSignal): Promise<void> {
  // Signed in by the session cookie, which the browser sends by itself.
  const res = await fetch("/api/events", {
    headers: { Accept: "text/event-stream" },
    signal,
  });
  if (!res.ok || !res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    let end = buffer.indexOf("\n\n");
    while (end !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (block.includes("event:change")) notify();
      end = buffer.indexOf("\n\n");
    }
  }
}

function start() {
  const ctrl = new AbortController();
  controller = ctrl;
  connect(ctrl.signal)
    .catch(() => {
      // Dropped or refused: retry below.
    })
    .finally(() => {
      if (controller === ctrl && listeners.size > 0) {
        retryTimer = window.setTimeout(start, 5000);
      }
    });
}

/** Call `listener` whenever the backend reports a change. Returns the unsubscribe function. */
export function subscribeToChanges(listener: Listener): () => void {
  listeners.add(listener);
  if (listeners.size === 1) start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.clearTimeout(retryTimer);
      controller?.abort();
      controller = null;
    }
  };
}
