import { useState } from "react";
import { KeyRound, Radio, Unplug } from "lucide-react";
import { Button } from "../ui/Button";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import type { Service } from "../../types/service";
import { createIngestKey, revokeIngestKey, sendTestReport } from "../../services/servicesApi";
import { ApiKeyBox } from "./ApiKeyBox";

interface ConnectAppPanelProps {
  service: Service;
  /** Called after the connection changes so the page re-fetches. */
  onChanged: () => void;
}

function LoadBar({ label, value }: { label: string; value?: number | null }) {
  if (value == null) return null;
  const color =
    value >= 90 ? "var(--color-critical)" : value >= 75 ? "var(--color-warning, #f5a524)" : "var(--color-healthy)";
  return (
    <div className="flex items-center gap-3 text-[16px]">
      <span className="w-16 text-[var(--color-text-secondary)]">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--color-surface-raised,rgba(255,255,255,0.08))]">
        <div className="h-full rounded-full" style={{ width: `${value}%`, background: color }} />
      </div>
      <span className="w-14 text-right font-mono">{value.toFixed(0)}%</span>
    </div>
  );
}

/**
 * Connect a real app to this service. The app sends its own numbers
 * (response time, request and error counts, events) with a secret API key, so
 * the dashboard shows what is happening inside it, live. If the app stops
 * reporting for 90 seconds, the service is marked Down.
 *
 * The key is shown only once, right after it is generated (only a hash is kept
 * on the server). Render with `key={service.id}` so it clears on selection change.
 */
export function ConnectAppPanel({ service, onChanged }: ConnectAppPanelProps) {
  const [newKey, setNewKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const connected = Boolean(service.pushEnabled);

  async function run(action: () => Promise<void>, fallback: string) {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
    } finally {
      setBusy(false);
    }
  }

  function handleGenerate() {
    if (connected && !window.confirm("Generate a new key? The current key will stop working right away.")) {
      return;
    }
    void run(async () => {
      setNewKey(await createIngestKey(service.id));
      onChanged();
    }, "Could not create a key.");
  }

  function handleDisconnect() {
    if (!window.confirm("Disconnect this app? Its API key will stop working.")) return;
    void run(async () => {
      await revokeIngestKey(service.id);
      setNewKey(null);
      onChanged();
    }, "Could not disconnect.");
  }

  function handleTest() {
    void run(async () => {
      await sendTestReport(service.id);
      setInfo("Test heartbeat received. The connection works.");
      onChanged();
    }, "The test report failed.");
  }

  return (
    <Panel className="flex flex-col">
      <PanelHeader>
        <PanelTitle>Connect your app</PanelTitle>
        <span className="font-mono text-[16px] text-[var(--color-text-muted)]">
          {connected ? "connected" : "not connected"}
        </span>
      </PanelHeader>

      <PanelBody className="flex flex-col gap-4">
        <p className="text-[17px] text-[var(--color-text-secondary)]">
          {connected
            ? `${service.name} is connected. Your app sends its own response times, request and error counts and events with an API key. If it goes quiet for 90 seconds, it shows as Down.`
            : `Let your own website or server report to ${service.name}. It gets a secret API key, and your app sends its real numbers (response time, requests, errors, events) to this dashboard. It's free and uses your own backend.`}
        </p>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={connected ? "secondary" : "primary"} disabled={busy} onClick={handleGenerate}>
            <KeyRound size={20} strokeWidth={1.75} />
            {connected ? "Generate new key" : "Connect your app"}
          </Button>
          {connected && (
            <>
              <Button size="sm" variant="secondary" disabled={busy} onClick={handleTest}>
                <Radio size={20} strokeWidth={1.75} />
                Send test heartbeat
              </Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={handleDisconnect}>
                <Unplug size={20} strokeWidth={1.75} />
                Disconnect
              </Button>
            </>
          )}
        </div>

        {info && <p className="text-[17px] text-[var(--color-healthy-strong)]">{info}</p>}
        {error && (
          <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[17px] text-[var(--color-critical-strong)]">
            {error}
          </p>
        )}

        {newKey && <ApiKeyBox apiKey={newKey} />}

        {connected && service.metricsAt ? (
          <div className="flex flex-col gap-2" aria-label="Machine load">
            <p className="text-[17px] font-medium text-[var(--color-text-primary)]">
              Machine load
              <span className="ml-2 font-mono text-[15px] font-normal text-[var(--color-text-muted)]">
                reported {new Date(service.metricsAt).toLocaleTimeString()}
              </span>
            </p>
            <LoadBar label="CPU" value={service.cpuPercent} />
            <LoadBar label="Memory" value={service.memoryPercent} />
            <LoadBar label="Disk" value={service.diskPercent} />
          </div>
        ) : (
          connected && (
            <p className="text-[16px] text-[var(--color-text-muted)]">
              Want CPU, memory and disk of a computer or server? Use &ldquo;Track a computer&rdquo; on the Metrics
              page: it gives you a ready-made agent to download. It only sends three percentages.
            </p>
          )
        )}
      </PanelBody>
    </Panel>
  );
}
