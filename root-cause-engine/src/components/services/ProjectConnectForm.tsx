import { useEffect, useState } from "react";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { Button } from "../ui/Button";
import { StatusBadge } from "../ui/StatusBadge";
import type { Service } from "../../types/service";
import { SERVICE_ROLE_LABEL } from "../../types/service";
import { createProject, type ProjectResult } from "../../services/projectsApi";
import { fetchServiceById, sendTestReport } from "../../services/servicesApi";
import { formatLatency, serviceStatusLabel } from "../../utils/services";
import { ApiKeyBox } from "./ApiKeyBox";
import { DB_PRESETS } from "./dbPresets";

interface ProjectConnectFormProps {
  kind: "website" | "app";
  onBack: () => void;
  /** Called after the project is created so the page re-fetches. */
  onChanged: () => void;
  /** Called when the user finishes, with the first service created (to select it). */
  onDone: (first?: Service) => void;
}

const INPUT_CLASS =
  "w-full rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2.5 py-1.5 text-[16px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)] focus:outline-none";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="label-caps text-[var(--color-text-muted)]">{label}</span>
      {children}
      {hint && <span className="text-[13.5px] text-[var(--color-text-muted)]">{hint}</span>}
    </label>
  );
}

/**
 * "I have a website" / "I have an app": one form with a field for every part
 * of the setup (website or app, backend, server, database). Fill in what you
 * have; everything you fill in is created, checked once for real, and linked
 * into the chain (website -> backend -> database, backend -> server).
 */
export function ProjectConnectForm({ kind, onBack, onChanged, onDone }: ProjectConnectFormProps) {
  const [name, setName] = useState("");
  const [frontendUrl, setFrontendUrl] = useState("");
  const [backendUrl, setBackendUrl] = useState("");
  const [serverAddress, setServerAddress] = useState("");
  const [dbPreset, setDbPreset] = useState(DB_PRESETS[0].label);
  const [dbHost, setDbHost] = useState("");
  const [dbPort, setDbPort] = useState(DB_PRESETS[0].port);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProjectResult | null>(null);
  const [heard, setHeard] = useState(false);
  const [testing, setTesting] = useState(false);

  const isWebsite = kind === "website";
  const appServiceId = result?.appServiceId ?? null;

  // For an app: poll until its first report arrives.
  useEffect(() => {
    if (!appServiceId || heard) return;
    const timer = setInterval(() => {
      fetchServiceById(appServiceId)
        .then((s) => {
          if (s?.lastCheckedAt) {
            setHeard(true);
            onChanged();
          }
        })
        .catch(() => {
          // Keep waiting; the next poll will try again.
        });
    }, 3000);
    return () => clearInterval(timer);
  }, [appServiceId, heard, onChanged]);

  function pickPreset(label: string) {
    setDbPreset(label);
    const preset = DB_PRESETS.find((p) => p.label === label);
    if (preset) setDbPort(preset.port);
  }

  const anyPart =
    kind === "app" ||
    frontendUrl.trim() !== "" ||
    backendUrl.trim() !== "" ||
    serverAddress.trim() !== "" ||
    dbHost.trim() !== "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const dbTypeLabel = DB_PRESETS.find((p) => p.label === dbPreset)?.label ?? "Database";
      const created = await createProject({
        kind,
        name: name.trim(),
        frontendUrl: isWebsite ? frontendUrl.trim() : undefined,
        backendUrl: backendUrl.trim(),
        serverAddress: serverAddress.trim(),
        dbHost: dbHost.trim(),
        dbPort: dbHost.trim() ? dbPort.trim() : "",
        dbType: dbHost.trim() ? dbTypeLabel : undefined,
      });
      setResult(created);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTest() {
    if (!appServiceId) return;
    setTesting(true);
    setError(null);
    try {
      await sendTestReport(appServiceId);
      setHeard(true);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The test failed.");
    } finally {
      setTesting(false);
    }
  }

  // ---------------------------------------------------------------- result
  if (result) {
    const nameOf = (id: string) => result.services.find((s) => s.id === id)?.name ?? id;
    return (
      <div className="flex flex-col gap-3 rounded-sm border border-[var(--color-border)] p-3">
        <span className="label-caps text-[var(--color-text-muted)]">
          {isWebsite ? "Website" : "App"} connected · {name.trim()}
        </span>

        <ul className="flex flex-col divide-y divide-[var(--color-border)] rounded-sm border border-[var(--color-border)]">
          {result.services.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
              <Check size={18} className="shrink-0 text-[var(--color-healthy-strong)]" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[18.5px] font-medium text-[var(--color-text-primary)]">{s.name}</div>
                <div className="truncate text-[13.5px] text-[var(--color-text-muted)]">
                  {s.role ? SERVICE_ROLE_LABEL[s.role] : ""}
                  {s.healthCheckUrl ? ` · ${s.healthCheckUrl}` : " · reports with the API key below"}
                </div>
              </div>
              {s.healthCheckUrl ? (
                <>
                  <span className="data-mono text-[14.5px] text-[var(--color-text-secondary)]">
                    {formatLatency(s.latencyMs)}
                  </span>
                  <StatusBadge
                    status={s.monitored ? s.status : "unknown"}
                    label={serviceStatusLabel(s)}
                    pulse={s.status === "critical"}
                  />
                </>
              ) : (
                <StatusBadge status="unknown" label={heard ? "Connected" : "Waiting"} />
              )}
            </li>
          ))}
        </ul>

        {result.links.length > 0 && (
          <div className="flex flex-col gap-1">
            <span className="label-caps text-[var(--color-text-muted)]">How they are connected (A → B means A depends on B)</span>
            <ul className="flex flex-col gap-0.5 text-[15px] text-[var(--color-text-secondary)]">
              {result.links.map((l) => (
                <li key={`${l.from}>${l.to}`} className="data-mono">
                  {nameOf(l.from)} → {nameOf(l.to)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.appKey && (
          <>
            <ApiKeyBox apiKey={result.appKey} />
            <p className="flex items-center gap-2 text-[15px] text-[var(--color-text-secondary)]">
              {heard ? (
                <>
                  <Check size={18} className="text-[var(--color-healthy-strong)]" />
                  Connected: your app&rsquo;s first report arrived
                </>
              ) : (
                <>
                  <Loader2 size={18} className="animate-spin text-[var(--color-text-muted)]" />
                  Waiting for your app&rsquo;s first report…
                </>
              )}
            </p>
          </>
        )}

        {error && (
          <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[15px] text-[var(--color-critical-strong)]">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {result.appKey && !heard && (
            <Button variant="secondary" disabled={testing} onClick={() => void handleTest()}>
              {testing ? "Sending…" : "Send a test heartbeat for me"}
            </Button>
          )}
          <Button variant="primary" onClick={() => onDone(result.services[0])}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------ form
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-sm border border-[var(--color-border)] p-3">
      <div className="flex items-center justify-between">
        <span className="label-caps text-[var(--color-text-muted)]">
          {isWebsite ? "I have a website" : "I have an app"}
        </span>
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 text-[14.5px] text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]"
        >
          <ArrowLeft size={16} /> Back
        </button>
      </div>

      <p className="text-[14.5px] text-[var(--color-text-muted)]">
        Fill in the parts you have and leave the rest empty. Each one is checked for real, and they are connected
        in the order {isWebsite ? "Website" : "App"} → Backend → Database (the Backend also uses the Server).
      </p>

      <Field label="Project name" hint="Anything you like, for example the name of your product.">
        <input
          className={INPUT_CLASS}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={isWebsite ? "My Shop" : "My Mobile App"}
          required
        />
      </Field>

      {isWebsite ? (
        <Field label="Website (what your users open)" hint="The public address of your website.">
          <input
            className={INPUT_CLASS}
            value={frontendUrl}
            onChange={(e) => setFrontendUrl(e.target.value)}
            placeholder="myshop.com"
          />
        </Field>
      ) : (
        <p className="rounded-sm border border-dashed border-[var(--color-border-strong)] px-3 py-2 text-[14.5px] text-[var(--color-text-muted)]">
          Your app itself has no address to check. After you connect, you get a secret API key and ready-to-run
          code, and your app reports its own speed, errors and events.
        </p>
      )}

      <Field label="Backend / API" hint="The health address of your backend, if it has one. For example a /health page.">
        <input
          className={INPUT_CLASS}
          value={backendUrl}
          onChange={(e) => setBackendUrl(e.target.value)}
          placeholder="api.myshop.com/health"
        />
      </Field>

      <Field
        label="Server"
        hint="The machine your backend runs on, as address:port. Use any port that is open on it, such as 22, 80 or 443."
      >
        <input
          className={INPUT_CLASS}
          value={serverAddress}
          onChange={(e) => setServerAddress(e.target.value)}
          placeholder="45.12.9.3:22"
        />
      </Field>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Field label="Database type">
          <select className={INPUT_CLASS} value={dbPreset} onChange={(e) => pickPreset(e.target.value)}>
            {DB_PRESETS.map((p) => (
              <option key={p.label} value={p.label}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex-1">
          <Field label="Database host">
            <input
              className={INPUT_CLASS}
              value={dbHost}
              onChange={(e) => setDbHost(e.target.value)}
              placeholder="db.myshop.com"
            />
          </Field>
        </div>
        <div className="sm:w-28">
          <Field label="Port">
            <input
              className={INPUT_CLASS}
              value={dbPort}
              onChange={(e) => setDbPort(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              placeholder="5432"
            />
          </Field>
        </div>
      </div>

      {error && (
        <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[15px] text-[var(--color-critical-strong)]">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={submitting || name.trim() === "" || !anyPart}>
          {submitting ? "Connecting…" : "Connect everything"}
        </Button>
        <Button type="button" variant="secondary" onClick={onBack}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
