import { useState } from "react";
import { Copy, Download, Laptop } from "lucide-react";
import { Button } from "../ui/Button";
import { addMonitoredService, createIngestKey } from "../../services/servicesApi";
import { fileSafe, nodeAgent, saveFile, serverAddress, windowsAgent } from "../../lib/agentDownloads";

const INPUT =
  "w-full max-w-xs rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2.5 py-1.5 text-[15.5px] text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none";

type Kind = "windows" | "other" | "here";

/** True when the app runs on the same computer as the person (local development). */
function isLocalSetup(): boolean {
  return ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
}

/**
 * Connects a computer or server to the Metrics page. The button makes a
 * "machine" in your workspace with a secret key; then you download a small
 * agent for that machine with the key and this server's address already
 * filled in. On Windows it needs nothing installed. The agent only sends three
 * percentages (CPU, memory, disk) every 30 seconds; it reads no files and
 * opens no ports.
 */
export function TrackThisComputer({ onCreated }: { onCreated?: () => void }) {
  const [name, setName] = useState("My Laptop");
  const [key, setKey] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind>(navigator.userAgent.includes("Windows") ? "windows" : "other");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = serverAddress();
  const fileBase = `rce-agent-${fileSafe(name)}`;

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const machine = await addMonitoredService({ name: name.trim() || "My Laptop", checkType: "PUSH" });
      setKey(await createIngestKey(machine.id));
      onCreated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the machine.");
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    if (!key) return;
    setError(null);
    try {
      if (kind === "windows") {
        saveFile(windowsAgent(key, url, name), `${fileBase}.bat`, "application/octet-stream");
      } else {
        saveFile(await nodeAgent(key, url), `${fileBase}.js`, "text/javascript");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not prepare the download.");
    }
  }

  async function copy() {
    if (!key) return;
    try {
      await navigator.clipboard.writeText(key);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the key is selectable on screen.
    }
  }

  if (!key) {
    return (
      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1">
          <span className="label-caps text-[var(--color-text-muted)]">Name the computer or server</span>
          <input className={INPUT} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
        </label>
        <Button type="button" size="sm" variant="primary" disabled={busy} onClick={() => void create()} className="self-start">
          <Laptop size={19} strokeWidth={1.75} />
          Track a computer
        </Button>
        {error && <p className="text-[14.5px] text-[var(--color-critical-strong)]">{error}</p>}
      </div>
    );
  }

  const tabs: { id: Kind; label: string }[] = [
    { id: "windows", label: "Windows" },
    { id: "other", label: "Linux / macOS" },
    ...(isLocalSetup() ? [{ id: "here" as Kind, label: "This computer (developer)" }] : []),
  ];

  return (
    <div className="flex flex-col gap-3 rounded-sm border border-[var(--color-accent)] p-3">
      <p className="text-[14.5px] text-[var(--color-text-secondary)]">
        &ldquo;{name}&rdquo; is ready. Choose the system of the computer you want to track, and run the agent on it.
      </p>
      <div className="flex flex-wrap gap-1" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={kind === t.id}
            onClick={() => setKind(t.id)}
            className={
              kind === t.id
                ? "rounded-xs border border-[var(--color-accent)] bg-[var(--color-accent-muted)] px-3 py-1 text-[14px] text-[var(--color-accent-strong)]"
                : "rounded-xs border border-[var(--color-border-strong)] px-3 py-1 text-[14px] text-[var(--color-text-muted)]"
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      {kind === "windows" && (
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-[14.5px] text-[var(--color-text-secondary)]">
          <li>
            <Button type="button" size="sm" variant="primary" onClick={() => void download()}>
              <Download size={17} strokeWidth={1.75} /> Download {fileBase}.bat
            </Button>{" "}
            (nothing else to install). Copy it to the computer you want to track, if that&rsquo;s another one.
          </li>
          <li>
            Double-click it. Windows may say &ldquo;Windows protected your PC&rdquo; because the file was just
            downloaded: click <strong className="text-[var(--color-text-primary)]">More info</strong>, then{" "}
            <strong className="text-[var(--color-text-primary)]">Run anyway</strong>.
          </li>
          <li>
            Answer <strong className="text-[var(--color-text-primary)]">Y</strong> to keep it running in the background,
            also after a restart. To stop it later, run the file with the word{" "}
            <code className="font-mono">remove</code> after it.
          </li>
        </ol>
      )}

      {kind === "other" && (
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-[14.5px] text-[var(--color-text-secondary)]">
          <li>
            <Button type="button" size="sm" variant="primary" onClick={() => void download()}>
              <Download size={17} strokeWidth={1.75} /> Download {fileBase}.js
            </Button>{" "}
            and copy it to the machine. It needs Node.js 18.15 or newer.
          </li>
          <li>
            Run it: <code className="font-mono text-[var(--color-text-primary)]">node {fileBase}.js</code>
          </li>
          <li>
            To keep it running after you log out:{" "}
            <code className="break-all font-mono text-[var(--color-text-primary)]">
              nohup node {fileBase}.js &gt; rce-agent.log 2&gt;&amp;1 &amp;
            </code>{" "}
            (or a systemd service, see the docs).
          </li>
        </ol>
      )}

      {kind === "here" && (
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-[14.5px] text-[var(--color-text-secondary)]">
          <li>
            Copy the key:{" "}
            <code className="break-all rounded-xs bg-[var(--color-bg-raised)] px-2 py-1 font-mono text-[13.5px] text-[var(--color-text-primary)]">
              {key}
            </code>{" "}
            <Button type="button" size="sm" variant="secondary" onClick={() => void copy()}>
              <Copy size={16} strokeWidth={1.75} /> {copied ? "Copied" : "Copy"}
            </Button>
          </li>
          <li>
            Double-click <strong className="text-[var(--color-text-primary)]">TRACK-THIS-PC.bat</strong> in the project
            folder and paste the key. (Only for the computer that runs this app.)
          </li>
        </ol>
      )}

      {error && <p className="text-[14.5px] text-[var(--color-critical-strong)]">{error}</p>}
      <p className="text-[14px] text-[var(--color-text-muted)]">
        The download contains this machine&rsquo;s secret key, so treat it like a password. It reports to {url}.
        Readings appear here within about a minute. If a tracked machine stops reporting for 90 seconds (turned off,
        asleep), it counts as down and an incident opens; pause or delete it on the Services page if that&rsquo;s
        expected.
      </p>
    </div>
  );
}
