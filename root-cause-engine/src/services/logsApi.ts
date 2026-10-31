import { apiGet } from "../lib/api";
import type { LogEntry, LogLevel } from "../types/log";

interface ApiLogLine {
  id: number;
  time: string;
  serviceId: string;
  level: LogLevel;
  message: string;
}

/** The newest real log lines reported by connected apps (newest first). */
export async function fetchLogs(): Promise<LogEntry[]> {
  const lines = await apiGet<ApiLogLine[]>("/logs");
  return lines.map((l) => ({
    id: String(l.id),
    // The log list shows and compares times as "HH:mm:ss" (local).
    timestamp: new Date(l.time).toLocaleTimeString("en-GB"),
    service: l.serviceId,
    level: l.level,
    message: l.message,
  }));
}
