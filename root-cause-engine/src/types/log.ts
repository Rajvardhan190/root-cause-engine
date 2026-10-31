import type { Status } from "./status";

export type LogLevel = "debug" | "info" | "warn" | "error" | "critical";

/** Maps a log level onto the shared Status vocabulary, for StatusDot/StatusBadge reuse. */
export const LOG_LEVEL_STATUS: Record<LogLevel, Status> = {
  debug: "unknown",
  info: "info",
  warn: "warning",
  error: "critical",
  critical: "critical",
};

export const LOG_LEVEL_LABEL: Record<LogLevel, string> = {
  debug: "DEBUG",
  info: "INFO",
  warn: "WARN",
  error: "ERROR",
  critical: "CRITICAL",
};

/**
 * A single structured log line. `service` is always a canonical service
 * id (see `data/services-mock.ts`) so logs can be filtered/joined with
 * services, incidents, and signals the same way everywhere else in the app.
 */
export interface LogEntry {
  id: string;
  timestamp: string;
  service: string;
  level: LogLevel;
  message: string;
  requestId?: string;
}
