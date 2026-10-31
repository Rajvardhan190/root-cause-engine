import { useState } from "react";
import { Copy } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHero } from "../../components/marketing/PageHero";
import { Reveal } from "../../components/motion/Reveal";
import { Button } from "../../components/ui/Button";

const INGEST_URL = "http://localhost:8080/api/ingest";

const SNIPPETS: { label: string; code: string }[] = [
  {
    label: "PowerShell",
    code: `Invoke-RestMethod -Method Post -Uri "${INGEST_URL}" \`
  -Headers @{ "X-Api-Key" = "YOUR_API_KEY" } \`
  -ContentType "application/json" \`
  -Body '{"latencyMs":120,"requests":300,"errors":4,"windowSeconds":60}'`,
  },
  {
    label: "curl",
    code: `curl -X POST ${INGEST_URL} \\
  -H "X-Api-Key: YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"latencyMs":120,"requests":300,"errors":4,"windowSeconds":60}'`,
  },
  {
    label: "Node.js",
    code: `// Run this every 30 seconds from your server.
setInterval(() => {
  fetch("${INGEST_URL}", {
    method: "POST",
    headers: { "X-Api-Key": "YOUR_API_KEY", "Content-Type": "application/json" },
    body: JSON.stringify({
      latencyMs: 120,   // your average response time
      requests: 300,    // requests handled in the window
      errors: 4,        // how many of them failed
      windowSeconds: 30,
      signals: [{ type: "DEPLOY", description: "v2 released", severity: "info" }],
    }),
  }).catch(() => {});
}, 30000);`,
  },
];

const FIELDS: { name: string; type: string; text: string }[] = [
  { name: "latencyMs", type: "number", text: "Your average response time in milliseconds." },
  { name: "p95LatencyMs", type: "number", text: "Optional. The response time 95% of requests beat." },
  { name: "requests", type: "number", text: "How many requests you handled since the last report." },
  { name: "errors", type: "number", text: "How many of those requests failed." },
  { name: "windowSeconds", type: "number", text: "How many seconds the counts cover (default 60). Used to work out requests per second." },
  { name: "up", type: "true / false", text: "Optional. Say outright that you are up or down. If left out, 50% or more errors counts as down." },
  { name: "cpuPercent", type: "0-100", text: "Optional. How busy the machine's processor is. The server agent sends this for you." },
  { name: "memoryPercent", type: "0-100", text: "Optional. How much of the machine's memory is in use." },
  { name: "diskPercent", type: "0-100", text: "Optional. How full the machine's main disk is." },
  {
    name: "logs",
    type: "list",
    text: 'Optional log lines, each with "level" (debug, info, warn or error) and "message". Up to 20 per report; messages are cut at 1000 characters. Never send passwords or personal data in logs.',
  },
  {
    name: "traces",
    type: "list",
    text: 'Optional request paths. Each has "name", "durationMs", "error" and a list of "spans" ({ "name", "service", "startMs", "durationMs", "error" }). A span\'s "service" can be the name of another connected service, which draws the path across them. Up to 5 traces of 30 spans per report.',
  },
  {
    name: "signals",
    type: "list",
    text: 'Optional events to show in Recent Signals, each with "type", "description" and "severity" (healthy, warning, critical or info). Up to 10 per report.',
  },
];

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked; the code is selectable.
    }
  }

  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-sm border border-[var(--color-border)] bg-[var(--color-bg-raised)] p-4 font-mono text-[16px] leading-relaxed text-[var(--color-text-secondary)]">
        {code}
      </pre>
      <button
        type="button"
        onClick={() => void copy()}
        className="absolute right-2 top-2 flex items-center gap-1 rounded-xs border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] px-2 py-1 text-[14px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
      >
        <Copy size={14} strokeWidth={1.75} />
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <Reveal>
      <section id={id} className="scroll-mt-24 border-t border-[var(--color-border)] pt-10">
        <h2 className="mb-4 text-[30px] font-semibold text-[var(--color-text-primary)]">{title}</h2>
        <div className="flex flex-col gap-4 text-[19.5px] leading-relaxed text-[var(--color-text-secondary)]">{children}</div>
      </section>
    </Reveal>
  );
}

/**
 * Plain-language documentation: the quick start, how to connect a website or
 * an app, and the full reference for the endpoint an app reports to.
 */
export function DocsPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState(0);

  return (
    <div>
      <PageHero
        eyebrow="Docs"
        title="Connect your website or app"
        description="Everything you need to start: the quick start, what each form field means, and how an app reports its own numbers."
      />

      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-5 py-14 sm:px-6">
        <nav aria-label="On this page" className="flex flex-wrap gap-2 text-[17px]">
          {[
            ["quick-start", "Quick start"],
            ["website", "Connect a website"],
            ["app", "Connect an app"],
            ["server-agent", "Server agent"],
            ["database", "Database health"],
            ["tracing", "Request traces"],
            ["reference", "Report reference"],
            ["incidents", "Incidents"],
            ["root-cause", "Root cause"],
            ["alerts", "Alerts"],
            ["status-page", "Status pages"],
          ].map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="rounded-xs border border-[var(--color-border-strong)] px-2.5 py-1 text-[var(--color-text-secondary)] hover:border-[var(--color-accent)] hover:text-[var(--color-text-primary)]"
            >
              {label}
            </a>
          ))}
        </nav>

        <Section id="quick-start" title="Quick start">
          <ol className="flex list-decimal flex-col gap-2 pl-6">
            <li>
              <a className="text-[var(--color-accent-strong)] hover:underline" href="/signup">
                Create an account
              </a>
              . It takes under a minute.
            </li>
            <li>
              Open <strong className="text-[var(--color-text-primary)]">Services</strong> and choose{" "}
              <strong className="text-[var(--color-text-primary)]">I have a website</strong> or{" "}
              <strong className="text-[var(--color-text-primary)]">I have an app</strong>.
            </li>
            <li>Fill in the parts you have and leave the rest empty. Click Connect everything.</li>
            <li>
              Each part is checked for real straight away. The parts are linked into a chain, and incidents open
              and close by themselves from then on.
            </li>
          </ol>
        </Section>

        <Section id="website" title="Connect a website">
          <p>Every field is optional. Fill in only what you have.</p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>
              <strong className="text-[var(--color-text-primary)]">Website</strong>: the public address, like
              myshop.com. It is visited every 15 seconds by default.
            </li>
            <li>
              <strong className="text-[var(--color-text-primary)]">Backend / API</strong>: a health address such
              as api.myshop.com/health.
            </li>
            <li>
              <strong className="text-[var(--color-text-primary)]">Server</strong>: the machine your backend runs
              on, as address:port, for example 45.12.9.3:22. Any open port works, such as 22, 80 or 443.
            </li>
            <li>
              <strong className="text-[var(--color-text-primary)]">Database</strong>: its type, host and port.
              We only check that it accepts connections. We never ask for its password.
            </li>
          </ul>
          <p>
            Later, open a service and choose <em>Edit</em> to change how often it is checked (15 seconds up to 30
            minutes), which status code counts as up, or a word the page must contain. Use{" "}
            <em>Add a part</em> on the project card to add a backend, server or database afterwards.
          </p>
        </Section>

        <Section id="app" title="Connect an app">
          <p>
            An app on a phone, or a server with no public address, can&rsquo;t be visited. Instead it reports in.
            Choose <strong className="text-[var(--color-text-primary)]">I have an app</strong>, and you get a
            secret API key. It is shown <strong className="text-[var(--color-text-primary)]">once</strong>; only a
            one-way hash is kept. Your app then sends its numbers to the report endpoint every 30 to 60 seconds.
          </p>
          <p>
            If it goes quiet for 90 seconds it is marked Down, because an app that stops reporting has usually
            crashed.
          </p>
        </Section>

        <Section id="server-agent" title="Server agent (CPU, memory, disk)">
          <p>
            To see how busy a computer or server is, a tiny agent runs on it and sends three percentages every 30
            seconds and nothing else: it reads no files, opens no ports and runs nothing it is told to.
          </p>
          <p>
            On the Metrics page press <strong className="text-[var(--color-text-primary)]">Track a computer</strong>,
            name it, and download the agent. Your secret key and this server&rsquo;s address are already inside the
            file, so treat it like a password.
          </p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>
              <strong className="text-[var(--color-text-primary)]">Windows:</strong> a .bat file, nothing to install.
              Double-click it (if Windows says &ldquo;Windows protected your PC&rdquo;, choose More info, Run anyway) and
              answer Y to keep it running in the background, also after a restart. Run it with the word{" "}
              <code className="font-mono">remove</code> to stop it.
            </li>
            <li>
              <strong className="text-[var(--color-text-primary)]">Linux / macOS:</strong> a .js file for Node.js 18.15
              or newer. Run <code className="font-mono">node rce-agent-NAME.js</code>. To keep it running on a Linux
              server, use a systemd service like this one:
            </li>
          </ul>
          <CodeBlock
            code={`# /etc/systemd/system/rce-agent.service
[Unit]
Description=Root-Cause Engine agent
After=network-online.target

[Service]
ExecStart=/usr/bin/node /opt/rce/rce-agent-NAME.js
Restart=always
User=nobody

[Install]
WantedBy=multi-user.target

# then: sudo systemctl enable --now rce-agent`}
          />
        </Section>

        <Section id="database" title="Database health (without sharing its password)">
          <p>
            Root-Cause Engine never asks for your database password. Instead, your own backend, which already can
            reach the database, checks it and reports the result. Connect the database as an app to get a key, then
            have your backend run a quick query and report the time it took, or report that it failed.
          </p>
          <CodeBlock
            code={`// Inside your backend, every 30 seconds (use your own database client).
setInterval(async () => {
  const started = Date.now();
  let up = true;
  try { await db.query("SELECT 1"); } catch { up = false; }
  fetch("${INGEST_URL}", {
    method: "POST",
    headers: { "X-Api-Key": "DATABASE_API_KEY", "Content-Type": "application/json" },
    body: JSON.stringify({ up, latencyMs: Date.now() - started }),
  }).catch(() => {});
}, 30000);`}
          />
        </Section>

        <Section id="tracing" title="Request traces">
          <p>
            A trace is the path of one request: which steps it took and how long each took. Send them inside your
            normal report, and name the connected service each step happened in.
          </p>
          <CodeBlock
            code={`{
  "traces": [{
    "name": "GET /checkout",
    "durationMs": 340,
    "spans": [
      { "name": "handle request", "service": "My Backend", "startMs": 0,  "durationMs": 340 },
      { "name": "load cart",      "service": "My Database", "startMs": 20, "durationMs": 280, "error": true }
    ]
  }]
}`}
          />
        </Section>

        <Section id="reference" title="Report reference">
          <p>
            <code className="rounded-xs bg-[var(--color-bg-raised)] px-1.5 py-0.5 font-mono text-[17px]">POST {INGEST_URL}</code>
            <br />
            Header: <code className="rounded-xs bg-[var(--color-bg-raised)] px-1.5 py-0.5 font-mono text-[17px]">X-Api-Key: your key</code>. Body: JSON.
            Every field is optional, and an empty body is a plain &ldquo;I&rsquo;m alive&rdquo; heartbeat. When
            the backend is hosted online, use its public address instead of localhost.
          </p>

          <div className="flex flex-wrap gap-1">
            {SNIPPETS.map((s, i) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setTab(i)}
                aria-pressed={tab === i}
                className={
                  tab === i
                    ? "rounded-xs border border-[var(--color-accent)] bg-[var(--color-accent-muted)] px-3 py-1 font-mono text-[16px] text-[var(--color-accent-strong)]"
                    : "rounded-xs border border-[var(--color-border-strong)] px-3 py-1 font-mono text-[16px] text-[var(--color-text-muted)]"
                }
              >
                {s.label}
              </button>
            ))}
          </div>
          <CodeBlock code={SNIPPETS[tab].code} />

          <h3 className="mt-2 text-[22px] font-medium text-[var(--color-text-primary)]">Body fields</h3>
          <ul className="flex flex-col divide-y divide-[var(--color-border)] rounded-sm border border-[var(--color-border)]">
            {FIELDS.map((f) => (
              <li key={f.name} className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-4">
                <span className="shrink-0 font-mono text-[17px] text-[var(--color-text-primary)] sm:w-44">
                  {f.name} <span className="text-[14px] text-[var(--color-text-muted)]">{f.type}</span>
                </span>
                <span className="text-[17.5px]">{f.text}</span>
              </li>
            ))}
          </ul>

          <h3 className="mt-2 text-[22px] font-medium text-[var(--color-text-primary)]">How reports are judged</h3>
          <ul className="flex list-disc flex-col gap-1.5 pl-6">
            <li>Errors of 50% or more of your requests count as down.</li>
            <li>Errors of 5% or more count as degraded.</li>
            <li>A response time over 1 second counts as degraded.</li>
            <li>No report for 90 seconds counts as down.</li>
          </ul>

          <h3 className="mt-2 text-[22px] font-medium text-[var(--color-text-primary)]">Responses</h3>
          <ul className="flex list-disc flex-col gap-1.5 pl-6">
            <li>
              <strong className="text-[var(--color-text-primary)]">200</strong>: accepted. The reply includes the
              current status.
            </li>
            <li>
              <strong className="text-[var(--color-text-primary)]">401</strong>: the key is missing or wrong.
            </li>
            <li>
              <strong className="text-[var(--color-text-primary)]">429</strong>: too frequent. Send at most one
              report per second.
            </li>
          </ul>
        </Section>

        <Section id="incidents" title="Incidents">
          <p>
            When a part we check fails two checks in a row, an incident opens by itself. A connected app opens
            one as soon as it reports a failure or goes silent. It resolves after two good checks, and the
            description records how long it lasted. A part has at most one open incident at a time.
          </p>
        </Section>

        <Section id="root-cause" title="Root cause analysis">
          <p>
            Open any incident that was opened automatically and you will see an analysis of what most likely went
            wrong. It works from your real check history and the chain of which part depends on which, using fixed
            rules:
          </p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>
              It looks at which connected parts were failing around the time of the incident. A part must fail two
              checks in a row to count, so one dropped check is ignored.
            </li>
            <li>
              A failing part with nothing failing beneath it is a <strong className="text-[var(--color-text-primary)]">candidate cause</strong>.
              The parts above it that failed <em>after</em> it are treated as knock-on effects.
            </li>
            <li>
              If a part fails while everything it depends on is healthy, it is named as{" "}
              <strong className="text-[var(--color-text-primary)]">the problem itself</strong>, because the things beneath it are ruled out.
            </li>
            <li>
              A healthy part in the middle of the chain stops a failure being blamed on something further down.
            </li>
            <li>
              If a part was getting much slower in the minutes before it failed, that is noted as a sign it was overloaded.
            </li>
          </ul>
          <p>
            <strong className="text-[var(--color-text-primary)]">Confidence</strong> is high (75% and over) when the order
            of failures fits the chain and the dependencies could be checked. It is lower when a part failed
            <em> before</em> the thing it depends on, when a dependency isn&rsquo;t connected so it can&rsquo;t be ruled out,
            or when the chain is incomplete. It never goes above 95%, because it is always a best guess.
          </p>
          <p>
            Every cause comes with suggestions: a <strong className="text-[var(--color-text-primary)]">quick fix</strong> that
            brings things back for now, a <strong className="text-[var(--color-text-primary)]">proper fix</strong> that removes
            the reason, and a short list of things to check. They are marked &ldquo;possible fix, not guaranteed&rdquo;, and
            the app never runs anything for you. To get the most certain answers, connect the whole chain: website, backend,
            server and database.
          </p>
        </Section>

        <Section id="alerts" title="Alerts">
          <p>
            Open <strong className="text-[var(--color-text-primary)]">Alerts</strong> in the sidebar, choose where
            alerts should go, add it, and press <strong className="text-[var(--color-text-primary)]">Send test</strong>.
          </p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>
              <strong className="text-[var(--color-text-primary)]">Discord</strong>: in your server open Server Settings,
              Integrations, Webhooks, create a webhook and copy its link. Only discord.com links are accepted.
            </li>
            <li>
              <strong className="text-[var(--color-text-primary)]">Slack</strong>: create a Slack app with Incoming
              Webhooks turned on, add a webhook for your channel, and copy its link. Only hooks.slack.com links are
              accepted.
            </li>
            <li>
              <strong className="text-[var(--color-text-primary)]">Telegram</strong>: message @BotFather, send /newbot and
              copy the token. Open your bot and press Start. Message @userinfobot to find your chat id.
            </li>
            <li>
              <strong className="text-[var(--color-text-primary)]">Email</strong>: needs a mail account that the person
              running the server sets up with the settings SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD and
              SMTP_FROM. For Gmail use smtp.gmail.com, port 587, and an app password, never your normal password.
            </li>
          </ul>
          <p>What you get:</p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>
              About 20 seconds after an incident opens, one message with the likely cause, what else was affected, and a
              first thing to try (marked as a possible fix, not a guarantee).
            </li>
            <li>
              One outage sends <strong className="text-[var(--color-text-primary)]">one</strong> message. If a database
              failure takes down the backend and the website, the other incidents are marked as covered.
            </li>
            <li>A short message when it recovers. Monitors that were removed or reset are not announced as recoveries.</li>
            <li>The same part can&rsquo;t alert the same channel again within 5 minutes, so a flapping part can&rsquo;t flood you.</li>
            <li>Only incidents from the last 15 minutes are sent, so adding a channel doesn&rsquo;t dump old news.</li>
            <li>
              For https:// websites, a warning 14 days and 3 days before the security certificate expires, and when it
              has expired.
            </li>
            <li>Channels are private: your alerts only ever go to channels you added, never to another account.</li>
          </ul>
          <p>
            Webhook links and bot tokens are encrypted before they are stored and are never shown again; the page only
            shows a masked hint. The server owner should set their own ALERT_SECRET, because it is the key used for that
            encryption. The Recent alerts list on the Alerts page records what was sent, covered, skipped or failed.
          </p>
        </Section>

        <Section id="status-page" title="Public status pages">
          <p>
            On a project card in Services, choose <em>Turn on public status page</em> and share the link. Anyone
            can open it without logging in. It shows whether the project is up, each part&rsquo;s status and 30-day
            uptime, and incidents from the last 30 days. It never shows addresses, hosts, keys or incident details.
            Turn it off and the link stops working.
          </p>
        </Section>

        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--color-border)] pt-10">
          <Button size="md" variant="primary" className="h-10 px-4 text-[20px]" onClick={() => navigate("/signup")}>
            Start Free Trial
          </Button>
          <Button size="md" variant="secondary" className="h-10 px-4 text-[20px]" onClick={() => navigate("/resources")}>
            Read the FAQ
          </Button>
        </div>
      </div>
    </div>
  );
}
