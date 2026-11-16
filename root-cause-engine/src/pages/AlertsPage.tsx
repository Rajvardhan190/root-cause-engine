import { useCallback, useEffect, useState } from "react";
import { ScreenHeader } from "../app-shell/screen";
import { Bell, Send, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../components/ui/Panel";
import {
  createChannel,
  deleteChannel,
  fetchAlertConfig,
  fetchAlertHistory,
  fetchChannels,
  setChannelEnabled,
  testChannel,
  type AlertChannel,
  type AlertConfig,
  type AlertHistoryRow,
  type ChannelKind,
} from "../services/alertsApi";
import { cn } from "../utils/cn";

const INPUT_CLASS =
  "w-full rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2.5 py-1.5 text-[15.5px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)] focus:outline-none";

const KIND_LABEL: Record<ChannelKind, string> = {
  discord: "Discord",
  slack: "Slack",
  telegram: "Telegram",
  email: "Email",
};

const EVENT_LABEL: Record<AlertHistoryRow["event"], string> = {
  OPENED: "Problem",
  RESOLVED: "Recovered",
  TEST: "Test",
  CERT: "Certificate",
};

const STATUS_LABEL: Record<AlertHistoryRow["status"], string> = {
  SENT: "Sent",
  FAILED: "Failed",
  COVERED: "Covered by another alert",
  THROTTLED: "Skipped (alerted a moment ago)",
};

const STATUS_STYLE: Record<AlertHistoryRow["status"], string> = {
  SENT: "border-[var(--color-healthy)] text-[var(--color-healthy-strong)]",
  FAILED: "border-[var(--color-critical)] text-[var(--color-critical-strong)]",
  COVERED: "border-[var(--color-border-strong)] text-[var(--color-text-muted)]",
  THROTTLED: "border-[var(--color-border-strong)] text-[var(--color-text-muted)]",
};

const STEPS: Record<ChannelKind, string[]> = {
  discord: [
    "Open your Discord server and go to Server Settings, then Integrations, then Webhooks.",
    "Click New Webhook, pick the channel the alerts should go to, and click Copy Webhook URL.",
    "Paste that link below.",
  ],
  slack: [
    "In Slack, open Apps (or api.slack.com/apps), create an app for your workspace and turn on Incoming Webhooks.",
    "Click Add New Webhook to Workspace and pick the channel the alerts should go to.",
    "Copy the link that starts with https://hooks.slack.com/services/ and paste it below.",
  ],
  telegram: [
    "In Telegram, message @BotFather and send /newbot. It gives you a bot token (long text with a colon in it).",
    "Open your new bot in Telegram and press Start. For a group, add the bot to the group instead.",
    "Find your chat id: message @userinfobot, and it replies with your id (a number). Paste the token and the id below.",
  ],
  email: [
    "Email uses the mail server that the person running this app has set up.",
    "Enter the address that should receive the alerts.",
  ],
};

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString();
}

/**
 * Alerts: where to send a message when something breaks. Add Discord, Slack,
 * Telegram or email, press "Send test", and from then on a message goes out
 * when an incident opens (naming the likely cause) and another when it
 * recovers. One outage sends one message, even if several parts fail.
 */
export function AlertsPage() {
  const navigate = useNavigate();
  const [config, setConfig] = useState<AlertConfig | null>(null);
  const [channels, setChannels] = useState<AlertChannel[]>([]);
  const [history, setHistory] = useState<AlertHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [kind, setKind] = useState<ChannelKind>("discord");
  const [name, setName] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [botToken, setBotToken] = useState("");
  const [chatId, setChatId] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<number | null>(null);
  const [testResults, setTestResults] = useState<Record<number, { ok: boolean; message: string }>>({});

  const load = useCallback(() => {
    Promise.all([fetchChannels(), fetchAlertHistory(50), fetchAlertConfig()])
      .then(([c, h, cfg]) => {
        setChannels(c);
        setHistory(h);
        setConfig(cfg);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load alerts."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await createChannel({
        kind,
        name: name.trim(),
        webhookUrl: kind === "discord" || kind === "slack" ? webhookUrl.trim() : undefined,
        botToken: kind === "telegram" ? botToken.trim() : undefined,
        chatId: kind === "telegram" ? chatId.trim() : undefined,
        email: kind === "email" ? email.trim() : undefined,
      });
      setName("");
      setWebhookUrl("");
      setBotToken("");
      setChatId("");
      setEmail("");
      load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not add the channel.");
    } finally {
      setSaving(false);
    }
  }

  async function act(id: number, action: () => Promise<void>) {
    setBusyId(id);
    setError(null);
    try {
      await action();
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work.");
    } finally {
      setBusyId(null);
    }
  }

  const emailBlocked = kind === "email" && config !== null && !config.emailAvailable;

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Alerts"
        technical="Notification channels"
        line="Get a message the moment something breaks, with the likely cause in it, and another when it recovers."
        actions={<Bell size={22} strokeWidth={1.75} className="text-[var(--color-accent)]" aria-hidden="true" />}
      />

      {error && (
        <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[15px] text-[var(--color-critical-strong)]">
          {error}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex min-w-0 flex-col gap-6">
      {/* Channels */}
      <Panel>
        <PanelHeader>
          <PanelTitle>Where alerts go</PanelTitle>
          <span className="font-mono text-[14px] text-[var(--color-text-muted)]">{channels.length} channels</span>
        </PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          {loading ? (
            <p className="font-mono text-[15.5px] text-[var(--color-text-muted)]">Loading&hellip;</p>
          ) : channels.length === 0 ? (
            <p className="text-[15px] text-[var(--color-text-muted)]">
              No alert channels yet. Add one below and press <strong>Send test</strong> to check it works.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-[var(--color-border)]">
              {channels.map((c) => {
                const result = testResults[c.id];
                const busy = busyId === c.id;
                return (
                  <li key={c.id} className="flex flex-col gap-2 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[16px] font-medium text-[var(--color-text-primary)]">
                          {c.name}
                          <span className="rounded-xs border border-[var(--color-border-strong)] px-1.5 py-0.5 label-caps text-[var(--color-text-muted)]">
                            {KIND_LABEL[c.kind]}
                          </span>
                          {!c.enabled && (
                            <span className="rounded-xs border border-[var(--color-warning)] px-1.5 py-0.5 label-caps text-[var(--color-warning-strong)]">
                              Off
                            </span>
                          )}
                        </div>
                        <div className="text-[14px] text-[var(--color-text-muted)]">
                          {c.hint} · added by {c.createdBy}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() =>
                            void act(c.id, async () => {
                              const r = await testChannel(c.id);
                              setTestResults((prev) => ({ ...prev, [c.id]: r }));
                            })
                          }
                        >
                          <Send size={17} strokeWidth={1.75} />
                          Send test
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => void act(c.id, async () => void (await setChannelEnabled(c.id, !c.enabled)))}
                        >
                          {c.enabled ? "Turn off" : "Turn on"}
                        </Button>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Remove ${c.name}`}
                          onClick={() => {
                            if (!window.confirm(`Remove the channel "${c.name}"?`)) return;
                            void act(c.id, () => deleteChannel(c.id));
                          }}
                          className="rounded-sm p-1.5 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-critical-strong)] disabled:opacity-40"
                        >
                          <Trash2 size={18} strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>

                    {result && (
                      <p
                        className={cn(
                          "text-[14.5px]",
                          result.ok ? "text-[var(--color-healthy-strong)]" : "text-[var(--color-critical-strong)]",
                        )}
                      >
                        {result.ok ? "Test message sent. Check the channel." : result.message}
                      </p>
                    )}
                    {!result && c.lastStatus === "failed" && c.lastDetail && (
                      <p className="text-[14.5px] text-[var(--color-critical-strong)]">
                        Last attempt failed: {c.lastDetail}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </PanelBody>
      </Panel>

      {/* History */}
      <Panel>
        <PanelHeader>
          <PanelTitle>Recent alerts</PanelTitle>
        </PanelHeader>
        <PanelBody>
          {history.length === 0 ? (
            <p className="text-[15px] text-[var(--color-text-muted)]">
              Nothing yet. When a monitored part goes down you will see what was sent here.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-[var(--color-border)]">
              {history.map((row, i) => (
                <li key={`${row.at}-${i}`} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:gap-4">
                  <span className="shrink-0 font-mono text-[14px] text-[var(--color-text-muted)] sm:w-44">
                    {formatTime(row.at)}
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-[15px] text-[var(--color-text-primary)]">
                    <span className="font-medium">{EVENT_LABEL[row.event]}</span>
                    <span
                      className={cn(
                        "rounded-xs border px-1.5 py-0.5 font-medium text-[12.5px]",
                        STATUS_STYLE[row.status],
                      )}
                    >
                      {STATUS_LABEL[row.status]}
                    </span>
                    {row.channel && <span className="text-[var(--color-text-secondary)]">to {row.channel}</span>}
                    {row.incidentId && (
                      <button
                        type="button"
                        onClick={() => navigate(`/incidents/${row.incidentId}`)}
                        className="font-mono text-[14px] text-[var(--color-accent-strong)] hover:underline"
                      >
                        {row.incidentId}
                      </button>
                    )}
                  </span>
                  {row.status === "FAILED" && row.detail && (
                    <span className="text-[14px] text-[var(--color-critical-strong)] sm:ml-auto">{row.detail}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </PanelBody>
      </Panel>

        </div>
        <div className="flex min-w-0 flex-col gap-6 xl:sticky xl:top-0 xl:self-start">
      {/* Add a channel */}
      <Panel>
        <PanelHeader>
          <PanelTitle>Add a channel</PanelTitle>
        </PanelHeader>
        <PanelBody>
          <form onSubmit={handleAdd} className="flex flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="flex flex-col gap-1 sm:w-48">
                <span className="label-caps text-[var(--color-text-muted)]">Send alerts to</span>
                <select className={INPUT_CLASS} value={kind} onChange={(e) => setKind(e.target.value as ChannelKind)}>
                  <option value="discord">Discord</option>
                  <option value="slack">Slack</option>
                  <option value="telegram">Telegram</option>
                  <option value="email">Email</option>
                </select>
              </label>
              <label className="flex flex-1 flex-col gap-1">
                <span className="label-caps text-[var(--color-text-muted)]">Name (anything you like)</span>
                <input
                  className={INPUT_CLASS}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    kind === "discord"
                      ? "Team Discord"
                      : kind === "slack"
                        ? "#alerts in Slack"
                        : kind === "telegram"
                          ? "My phone"
                          : "My email"
                  }
                  maxLength={80}
                  required
                />
              </label>
            </div>

            <details className="rounded-sm border border-[var(--color-border)] px-3 py-2" open>
              <summary className="cursor-pointer text-[15px] text-[var(--color-text-secondary)]">
                How to get this ({KIND_LABEL[kind]})
              </summary>
              <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-5 text-[14.5px] leading-relaxed text-[var(--color-text-secondary)]">
                {STEPS[kind].map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </details>

            {(kind === "discord" || kind === "slack") && (
              <label className="flex flex-col gap-1">
                <span className="label-caps text-[var(--color-text-muted)]">Webhook link</span>
                <input
                  className={INPUT_CLASS}
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder={
                    kind === "slack" ? "https://hooks.slack.com/services/…" : "https://discord.com/api/webhooks/…"
                  }
                  autoComplete="off"
                  required
                />
              </label>
            )}

            {kind === "telegram" && (
              <div className="flex flex-col gap-3 sm:flex-row">
                <label className="flex flex-[2] flex-col gap-1">
                  <span className="label-caps text-[var(--color-text-muted)]">Bot token</span>
                  <input
                    className={INPUT_CLASS}
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                    placeholder="123456789:ABC…"
                    autoComplete="off"
                    required
                  />
                </label>
                <label className="flex flex-1 flex-col gap-1">
                  <span className="label-caps text-[var(--color-text-muted)]">Chat id</span>
                  <input
                    className={INPUT_CLASS}
                    value={chatId}
                    onChange={(e) => setChatId(e.target.value)}
                    placeholder="123456789"
                    required
                  />
                </label>
              </div>
            )}

            {kind === "email" && (
              <label className="flex flex-col gap-1">
                <span className="label-caps text-[var(--color-text-muted)]">Email address</span>
                <input
                  className={INPUT_CLASS}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </label>
            )}

            {emailBlocked && (
              <p className="rounded-sm border border-[var(--color-warning)]/50 px-3 py-2 text-[14.5px] text-[var(--color-warning-strong)]">
                Email isn&rsquo;t set up on this server, so it can&rsquo;t be used yet. The person running the server needs
                to give it an SMTP mail account first (see the docs). Discord, Slack and Telegram work without it.
              </p>
            )}

            <p className="text-[14px] text-[var(--color-text-muted)]">
              Links and tokens are encrypted when saved and are never shown again.
            </p>

            {formError && (
              <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[14.5px] text-[var(--color-critical-strong)]">
                {formError}
              </p>
            )}

            <div>
              <Button type="submit" variant="primary" disabled={saving || emailBlocked || name.trim() === ""}>
                {saving ? "Adding…" : "Add channel"}
              </Button>
            </div>
          </form>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <PanelTitle>How alerts work</PanelTitle>
        </PanelHeader>
        <PanelBody>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-relaxed text-[var(--color-text-secondary)]">
            <li>When a part goes down, an incident opens by itself. About 20 seconds later one message is sent.</li>
            <li>
              The message names the likely cause, the other parts affected, and a first thing to try, marked as a
              possible fix and not a guarantee.
            </li>
            <li>
              If one failure takes several parts down, you get <strong>one</strong> message, not one per part.
            </li>
            <li>When it recovers, a short &ldquo;recovered&rdquo; message follows.</li>
            <li>The same part can&rsquo;t alert the same channel again within 5 minutes, so a flapping part won&rsquo;t flood you.</li>
          </ul>
        </PanelBody>
      </Panel>
        </div>
      </div>
    </div>
  );
}
