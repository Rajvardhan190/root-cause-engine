import { apiDelete, apiGet, apiPost, apiPut } from "../lib/api";

/**
 * Alert channels (Discord, Slack, Telegram, email) and the history of what was sent.
 * The secret part of a channel (webhook link, bot token) is encrypted on the
 * server and never returned: only a masked hint is.
 */

export type ChannelKind = "discord" | "slack" | "telegram" | "email";

export interface AlertConfig {
  /** True when the server owner has set up an SMTP server for email alerts. */
  emailAvailable: boolean;
  publicUrl: string;
}

export interface AlertChannel {
  id: number;
  kind: ChannelKind;
  name: string;
  /** A masked description, e.g. "Discord webhook ending …a1b2". */
  hint: string;
  enabled: boolean;
  createdBy: string;
  createdAt: string;
  /** "ok" or "failed" after the last attempt to send; null if never tried. */
  lastStatus: "ok" | "failed" | null;
  lastDetail: string | null;
  lastAt: string | null;
}

export interface NewChannel {
  kind: ChannelKind;
  name: string;
  webhookUrl?: string;
  botToken?: string;
  chatId?: string;
  email?: string;
}

export interface AlertHistoryRow {
  at: string;
  channel: string | null;
  incidentId: string | null;
  event: "OPENED" | "RESOLVED" | "TEST" | "CERT";
  status: "SENT" | "FAILED" | "COVERED" | "THROTTLED";
  detail: string | null;
}

export const fetchAlertConfig = () => apiGet<AlertConfig>("/alerts/config");

export const fetchChannels = () => apiGet<AlertChannel[]>("/alerts/channels");

export const createChannel = (channel: NewChannel) => apiPost<AlertChannel>("/alerts/channels", channel);

export const setChannelEnabled = (id: number, enabled: boolean) =>
  apiPut<AlertChannel>(`/alerts/channels/${id}`, { enabled });

export const deleteChannel = (id: number) => apiDelete(`/alerts/channels/${id}`);

/** Sends a test message right now. `ok: false` carries a plain-English reason. */
export const testChannel = (id: number) => apiPost<{ ok: boolean; message: string }>(`/alerts/channels/${id}/test`, {});

export const fetchAlertHistory = (limit = 50) => apiGet<AlertHistoryRow[]>(`/alerts/history?limit=${limit}`);
