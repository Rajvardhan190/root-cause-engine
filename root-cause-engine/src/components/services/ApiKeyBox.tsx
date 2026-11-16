import { useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "../ui/Button";

/** Where a connected app sends its data. `localhost` works for apps on this
 *  computer; once the backend is deployed, use that server's public address. */
const INGEST_URL = "http://localhost:8080/api/ingest";

type SnippetTab = "powershell" | "curl" | "node";

const TAB_LABEL: Record<SnippetTab, string> = {
  powershell: "PowerShell",
  curl: "curl",
  node: "Node.js",
};

function buildSnippet(tab: SnippetTab, key: string): string {
  if (tab === "powershell") {
    return [
      `Invoke-RestMethod -Method Post -Uri "${INGEST_URL}" \``,
      `  -Headers @{ "X-Api-Key" = "${key}" } \``,
      `  -ContentType "application/json" \``,
      `  -Body '{"latencyMs":120,"requests":300,"errors":4,"windowSeconds":60}'`,
    ].join("\n");
  }
  if (tab === "curl") {
    return [
      `curl -X POST ${INGEST_URL} \\`,
      `  -H "X-Api-Key: ${key}" \\`,
      `  -H "Content-Type: application/json" \\`,
      `  -d '{"latencyMs":120,"requests":300,"errors":4,"windowSeconds":60}'`,
    ].join("\n");
  }
  return [
    `// Run this every 30 seconds from your server.`,
    `setInterval(() => {`,
    `  fetch("${INGEST_URL}", {`,
    `    method: "POST",`,
    `    headers: { "X-Api-Key": "${key}", "Content-Type": "application/json" },`,
    `    body: JSON.stringify({`,
    `      latencyMs: 120,        // your average response time`,
    `      requests: 300,         // requests handled in the window`,
    `      errors: 4,             // how many of them failed`,
    `      windowSeconds: 30,`,
    `      signals: [{ type: "DEPLOY", description: "v2 released", severity: "info" }],`,
    `    }),`,
    `  }).catch(() => {});`,
    `}, 30000);`,
  ].join("\n");
}

/**
 * Shows a freshly generated API key (once) with copy buttons and ready-to-run
 * code for PowerShell, curl and Node.js. Shared by the "Connect your app"
 * panel and the add-monitor wizard.
 */
export function ApiKeyBox({ apiKey }: { apiKey: string }) {
  const [tab, setTab] = useState<SnippetTab>("powershell");
  const [copied, setCopied] = useState<"key" | "snippet" | null>(null);

  async function copy(text: string, what: "key" | "snippet") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // Clipboard can be blocked; the text is selectable, so the user can copy by hand.
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-sm border border-[var(--color-accent)] p-3">
      <p className="text-[15px] text-[var(--color-warning-strong)]">
        Copy your API key now. For security it is shown only this once.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-xs bg-[var(--color-bg-raised)] px-2 py-1.5 font-mono text-[14.5px] text-[var(--color-text-primary)]">
          {apiKey}
        </code>
        <Button size="sm" variant="secondary" onClick={() => void copy(apiKey, "key")}>
          <Copy size={18} strokeWidth={1.75} />
          {copied === "key" ? "Copied" : "Copy"}
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(Object.keys(TAB_LABEL) as SnippetTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={
                tab === t
                  ? "rounded-xs border border-[var(--color-accent)] bg-[var(--color-accent-muted)] px-2 py-1 font-mono text-[14.5px] text-[var(--color-accent-strong)]"
                  : "rounded-xs border border-[var(--color-border-strong)] px-2 py-1 font-mono text-[14.5px] text-[var(--color-text-muted)]"
              }
            >
              {TAB_LABEL[t]}
            </button>
          ))}
          <Button
            size="sm"
            variant="secondary"
            className="ml-auto"
            onClick={() => void copy(buildSnippet(tab, apiKey), "snippet")}
          >
            <Copy size={18} strokeWidth={1.75} />
            {copied === "snippet" ? "Copied" : "Copy code"}
          </Button>
        </div>
        <pre className="overflow-x-auto rounded-xs bg-[var(--color-bg-raised)] p-3 font-mono text-[14px] text-[var(--color-text-secondary)]">
          {buildSnippet(tab, apiKey)}
        </pre>
        <p className="text-[14px] text-[var(--color-text-muted)]">
          Run it from the machine your app is on. {INGEST_URL} works for apps on this computer; after you deploy
          this backend, use its public address instead. Every field is optional, and an empty report is a simple
          &ldquo;I&rsquo;m alive&rdquo; heartbeat.
        </p>
      </div>
    </div>
  );
}
